"""Handybara local backend: only the tools a browser cannot do (LibreOffice, PyMuPDF, ffmpeg, yt-dlp, rembg).
Everything else runs in the browser from static/, so static/ alone can be hosted publicly."""
import os, re, shutil, subprocess, sys, tempfile, threading, urllib.parse, urllib.request, webbrowser
from pathlib import Path

import uvicorn
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.background import BackgroundTask
from starlette.middleware.trustedhost import TrustedHostMiddleware

app = FastAPI()
HERE = Path(__file__).parent
HOSTS = ("127.0.0.1", "localhost")
# Block DNS rebinding (Host header) ...
app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(HOSTS))


@app.middleware("http")
async def same_origin_only(request: Request, call_next):
    """... and cross-site form posts: a page on another site can POST to 127.0.0.1 without any CORS check."""
    origin = request.headers.get("origin")
    if request.method == "POST" and origin and urllib.parse.urlparse(origin).hostname not in HOSTS:
        return JSONResponse({"detail": "Cross-site request blocked"}, 403)
    return await call_next(request)


# ---------- helpers ----------
def fail(msg, code=400):
    raise HTTPException(code, msg)


def workdir():
    """Temp dir per request. reply() deletes it after the download; this deletes it if the endpoint fails."""
    d = Path(tempfile.mkdtemp(prefix="handybara_"))
    try:
        yield d
    except BaseException:
        shutil.rmtree(d, True)
        raise


def save(d, f: UploadFile) -> tuple[Path, str]:
    """Returns (path, original name without extension). The path is always in.<ext>: pandoc expands [ ] in names, for example."""
    name = Path(f.filename or "file")
    p = d / ("in" + (name.suffix.lower() if re.fullmatch(r"\.\w+", name.suffix) else ""))
    p.write_bytes(f.file.read())
    return p, name.stem


def reply(d, out: Path, name=None):
    return FileResponse(out, filename=name or out.name, background=BackgroundTask(shutil.rmtree, d, True))


def run(cmd, what):
    try:
        r = subprocess.run(cmd, stdin=subprocess.DEVNULL, capture_output=True, encoding="utf-8", errors="replace")
    except FileNotFoundError:
        fail(f"{what} is not installed", 501)
    if r.returncode:
        fail(f"{what} failed: {r.stderr[-400:]}", 500)


def which_any(*names):
    return next((p for n in names if (p := shutil.which(n))), None)


def soffice(src: Path, d: Path) -> Path:
    exe = which_any("soffice", "libreoffice") or next(
        (p for p in (r"C:\Program Files\LibreOffice\program\soffice.exe", "/Applications/LibreOffice.app/Contents/MacOS/soffice") if os.path.exists(p)), None)
    if not exe:
        fail("LibreOffice is not installed (needed for Word -> PDF)", 501)
    # own profile per request: LibreOffice allows only one process per profile
    run([exe, f"-env:UserInstallation={(d / 'profile').as_uri()}", "--headless", "--convert-to", "pdf", "--outdir", str(d), str(src)], "LibreOffice")
    out = d / (src.stem + ".pdf")
    return out if out.exists() else fail("LibreOffice produced no output", 500)


@app.get("/api/ping")
def ping():
    return {"ok": True}  # the frontend uses this to tell "local server" from "static hosting"


# ---------- Documents / PDF ----------
PDF_LEVELS = {"screen": (72, 60), "ebook": (150, 75), "printer": (300, 85)}  # image dpi, JPEG quality


@app.post("/api/pdf-compress")
def pdf_compress(file: UploadFile = File(...), level: str = Form("ebook"), d: Path = Depends(workdir)):
    import pymupdf
    if level not in PDF_LEVELS:
        fail("Bad level")
    src, stem = save(d, file)
    out = d / "out.pdf"
    dpi, quality = PDF_LEVELS[level]
    try:
        doc = pymupdf.open(src)
    except pymupdf.FileDataError:
        fail("This is not a readable PDF")
    with doc:
        if doc.needs_pass:
            fail("Password-protected PDFs are not supported")
        doc.rewrite_images(dpi_threshold=dpi * 3 // 2, dpi_target=dpi, quality=quality)
        doc.save(out, garbage=4, deflate=True, use_objstms=1)
    return reply(d, out, f"{stem}_small.pdf")


@app.post("/api/pdf-to-word")
def pdf_to_word(file: UploadFile = File(...), d: Path = Depends(workdir)):
    from pdf2docx import Converter
    src, stem = save(d, file)
    out = d / "out.docx"
    cv = Converter(str(src))
    try:
        cv.convert(str(out))
    finally:
        cv.close()
    return reply(d, out, stem + ".docx")


@app.post("/api/word-to-pdf")
def word_to_pdf(file: UploadFile = File(...), d: Path = Depends(workdir)):
    src, stem = save(d, file)
    return reply(d, soffice(src, d), stem + ".pdf")


@app.post("/api/word-to-md")
def word_to_md(file: UploadFile = File(...), d: Path = Depends(workdir)):
    import pypandoc
    src, stem = save(d, file)
    out = d / "out.md"
    pypandoc.convert_file(str(src), "gfm", outputfile=str(out), extra_args=["--wrap=none"])
    return reply(d, out, stem + ".md")


@app.post("/api/image-bg-remove")
def image_bg_remove(file: UploadFile = File(...), d: Path = Depends(workdir)):
    try:
        from rembg import remove
    except ImportError:
        fail("The background remover is optional and not installed. See the README.", 501)
    src, stem = save(d, file)
    out = d / "out.png"
    out.write_bytes(remove(src.read_bytes()))
    return reply(d, out, f"{stem}_nobg.png")


# ---------- Media ----------
FFMPEG = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"


def ffmpeg_dir() -> Path:
    """yt-dlp wants a binary literally named 'ffmpeg'; imageio-ffmpeg's is versioned, so copy it once."""
    import imageio_ffmpeg
    d = HERE / ".bin"; d.mkdir(exist_ok=True)
    dst = d / FFMPEG
    if not dst.exists():
        shutil.copy(imageio_ffmpeg.get_ffmpeg_exe(), dst); dst.chmod(0o755)
    return d


MEDIA_FMT = {"mp3", "wav", "m4a", "ogg", "flac", "mp4", "webm", "mkv", "gif"}


@app.post("/api/media-convert")
def media_convert(file: UploadFile = File(...), format: str = Form(...), d: Path = Depends(workdir)):
    if format not in MEDIA_FMT:
        fail("Bad format")
    src, stem = save(d, file)
    out = d / f"out.{format}"
    name = f"{stem}_converted.{format}" if src.suffix == out.suffix else f"{stem}.{format}"
    # m4a and ogg can hold video, so ffmpeg would keep it. mp4: many players cannot show 10-bit or 4:4:4 color, and yuv420p needs even sizes
    extra = {"mp4": ["-pix_fmt", "yuv420p", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2"], "gif": ["-vf", "fps=12,scale=480:-1:flags=lanczos"], "m4a": ["-vn"], "ogg": ["-vn"]}.get(format, [])
    run([str(ffmpeg_dir() / FFMPEG), "-y", "-i", str(src), *extra, str(out)], "ffmpeg")
    return reply(d, out, name)


# noplaylist only helps when the link names a video too; playlist_items stops a playlist or channel link from fetching everything
YT_OPTS = {"quiet": True, "noplaylist": True, "playlist_items": "1"}


@app.post("/api/yt-info")
def yt_info(url: str = Form("")):
    from yt_dlp import YoutubeDL
    try:
        with YoutubeDL(YT_OPTS) as y:
            info = y.extract_info(url, download=False)
    except Exception as e:
        fail(f"Could not read video: {e}")
    if "entries" in info:
        info = next(iter(info["entries"]), None) or fail("That link has no videos")
    heights = sorted({f["height"] for f in info.get("formats", []) if f.get("height") and f.get("vcodec") != "none"}, reverse=True)
    return {"title": info.get("title"), "heights": heights}


@app.post("/api/yt-download")
def yt_download(url: str = Form(""), kind: str = Form("mp4"), height: int = Form(1080), d: Path = Depends(workdir)):
    from yt_dlp import YoutubeDL
    if kind not in ("mp3", "mp4"):
        fail("Bad kind")
    opts = {**YT_OPTS, "outtmpl": str(d / "%(title).80s.%(ext)s"), "ffmpeg_location": str(ffmpeg_dir())}
    if kind == "mp3":
        opts |= {"format": "bestaudio/best", "postprocessors": [{"key": "FFmpegExtractAudio", "preferredcodec": "mp3", "preferredquality": "192"}]}
    else:
        # prefer H.264/AAC: AV1/Opus inside .mp4 won't play in many players (e.g. default Windows)
        opts |= {"format": f"bestvideo[height<={height}]+bestaudio/best[height<={height}]/best", "merge_output_format": "mp4",
                 "format_sort": ["vcodec:h264", "res", "acodec:m4a"]}
    try:
        with YoutubeDL(opts) as y:
            y.download([url])
    except Exception as e:
        fail(f"Download failed (if this keeps happening, delete the .venv folder and start again to update): {e}", 502)
    out = next((p for p in d.iterdir() if p.suffix == f".{kind}"), None) or fail("No output file", 500)
    return reply(d, out)


app.mount("/", StaticFiles(directory=HERE / "static", html=True))

URL = "http://127.0.0.1:8000"


def already_running():
    try:
        return urllib.request.urlopen(URL + "/api/ping", timeout=1).read() == b'{"ok":true}'
    except Exception:
        return False


if __name__ == "__main__":
    if already_running():  # started twice: just show it
        webbrowser.open(URL)
        sys.exit()
    threading.Timer(1.5, webbrowser.open, [URL]).start()  # after uvicorn is listening
    uvicorn.run(app, host="127.0.0.1", port=8000)  # localhost only: this app can run commands and download files

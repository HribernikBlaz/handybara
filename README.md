# Handybara

54 tools for coders, testers and students, running on your own computer: JWT, JSON, cron, fake data, mock APIs, flashcards, citations, PDF and Word tools, audio/video convert and more.

Your files stay on your device. Only Translator, DOI lookup, HTTP requests and the YouTube downloader contact other services.

## Run locally

```
git clone https://github.com/HribernikBlaz/handybara.git
cd handybara
```

**Linux**
```
sudo apt install python3-venv libreoffice-writer ghostscript
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```

**Windows**: install Python, [LibreOffice](https://www.libreoffice.org) and [Ghostscript](https://ghostscript.com), then
```
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python app.py
```

| Tool | Needs |
|---|---|
| Word → PDF | LibreOffice |
| PDF → Word, Word → Markdown | Python packages only |
| Compress PDF | Ghostscript |
| Background remover | `pip install "rembg[cpu]"` (optional, ~170 MB model on first use) |
| Audio/video convert, YouTube | nothing extra (ffmpeg and the Deno runtime come with the Python packages) |

The server listens on `127.0.0.1:8000` only and rejects cross-site requests. YouTube breaks when YouTube changes: `pip install -U -r requirements.txt`. Do not host this server publicly.

## Adding a tool

Add `fileTool({...})`, `textTool({...})` or `tool({...})` to a file in `static/` (`dev.js`, `testing.js`, `study.js`, `tools.js`). A tool that does its work in the browser gives `run`; one that needs the Python server gives `endpoint` and is hidden automatically on static hosting. Libraries live in `static/vendor/` and load on first use via `vendor('vendor/x.js')`; add new files to `FILES` in `static/sw.js` so they work offline. A tool that saves what the user types needs `noShare: true`; mark inputs that hold secrets with `data-private`.

Check your changes with `node test.js`.

Third-party code in `static/vendor/`: pdf-lib, js-yaml, marked, jsdiff, SheetJS (xlsx mini), qrcode-generator, sql-formatter, KaTeX, cronstrue, @faker-js/faker (MIT, Apache-2.0 or BSD-3-Clause; see `static/vendor/LICENSES.txt`).

## License

[MIT](LICENSE)

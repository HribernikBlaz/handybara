# Handybara

Tools for coders, testers and students: JWT, JSON, cron, fake data, mock APIs, flashcards, PDF tools, citations and more (47 in the browser, 7 more locally).

Two ways to run it:

| | What you get | How |
|---|---|---|
| **Hosted (static)** | 47 tools, all run in the browser, files stay on your device (Translator, DOI lookup and HTTP requests contact other services) | Publish the `static/` folder (see below) |
| **Local** | Everything above, plus Word ↔ PDF, Word → Markdown, PDF compress, audio/video convert, background remover, YouTube | Run `app.py` |

## Publish for everyone

Only the `static/` folder is the website. Do **not** upload the project root (`.venv` and `.bin` are over 1 GB).

- **Cloudflare Pages** (recommended): Workers & Pages, Create, Pages, Upload assets, drop the `static` folder. You get `yourname.pages.dev`.
- **Netlify**: drag the `static` folder onto app.netlify.com/drop, or connect a repo (`netlify.toml` already sets `publish = "static"`). You get `yourname.netlify.app`.
- **GitHub Pages**: push the contents of `static/` to a repo and enable Pages. You get `yourname.github.io/repo`.

The site installs as an app and works offline after the first visit (`static/sw.js`), except tools that need an online service and fake-data languages you have not used yet. After you deploy a breaking change, bump `VERSION` in `static/sw.js`.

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

| Local-only tool | Needs |
|---|---|
| Word → PDF | LibreOffice |
| PDF → Word, Word → Markdown | Python packages only |
| Compress PDF | Ghostscript |
| Background remover | `pip install "rembg[cpu]"` (optional, ~170 MB model on first use) |
| Audio/video convert, YouTube | nothing extra (ffmpeg and the Deno runtime come with the Python packages) |

The server listens on `127.0.0.1:8000` only and rejects cross-site requests. YouTube breaks when YouTube changes: `pip install -U -r requirements.txt`. The YouTube downloader is local-only on purpose; do not host it publicly.

## Adding a tool

Add `fileTool({...})`, `textTool({...})` or `tool({...})` to a file in `static/` (`dev.js`, `testing.js`, `study.js`, `tools.js`). A tool that does its work in the browser gives `run`; one that needs the Python server gives `endpoint` and is hidden automatically on static hosting. Libraries live in `static/vendor/` and load on first use via `vendor('vendor/x.js')`; add new files to `FILES` in `static/sw.js` so they work offline. A tool that saves what the user types needs `noShare: true`; mark inputs that hold secrets with `data-private`.

Check your changes with `node test.js`.

Third-party code in `static/vendor/`: pdf-lib, js-yaml, marked, jsdiff, SheetJS (xlsx mini), qrcode-generator, sql-formatter, KaTeX, cronstrue, @faker-js/faker (MIT, Apache-2.0 or BSD-3-Clause; see `static/vendor/LICENSES.txt`).

## License

[MIT](LICENSE)

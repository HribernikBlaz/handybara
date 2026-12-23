# Handybara

54 tools for coders, testers and students, running on your own computer: JWT, JSON, cron, fake data, mock APIs, flashcards, citations, PDF and Word tools, audio/video convert and more.

Your files stay on your device. Only Translator, DOI lookup, HTTP requests and the YouTube downloader contact other services.

## Start

1. Get the code: **Code → Download ZIP** on GitHub and unzip it, or `git clone https://github.com/HribernikBlaz/handybara.git`
2. Start it:
   - **Windows:** double-click `start.bat`
   - **Mac:** double-click `start.command`
   - **Linux:** run `./start.sh` in a terminal, or right-click `start.sh` → **Run as a Program**

The app opens in your browser at http://127.0.0.1:8000. Close the window to stop it.

The first start downloads Python and all packages (several hundred MB), so it takes a few minutes. It also offers to install LibreOffice, which only Word → PDF needs. If Windows or Mac warns about a downloaded file: on Windows choose **More info → Run anyway**, on Mac allow it in **System Settings → Privacy & Security**.

The background remover is optional: open a terminal in this folder and run `.bin/uv pip install "rembg[cpu]"` (Windows: `.bin\uv`; just `uv` if you already had it), plus a ~170 MB model on first use.

The server listens on `127.0.0.1:8000` only and rejects cross-site requests. If YouTube stops working, delete the `.venv` folder and start again to get the newest version. Do not host this server publicly.

## Adding a tool

Add `fileTool({...})`, `textTool({...})` or `tool({...})` to a file in `static/` (`dev.js`, `testing.js`, `study.js`, `tools.js`). A tool that does its work in the browser gives `run`; one that needs the Python server gives `endpoint` and is hidden automatically on static hosting. Libraries live in `static/vendor/` and load on first use via `vendor('vendor/x.js')`; add new files to `FILES` in `static/sw.js` so they work offline. A tool that saves what the user types needs `noShare: true`; mark inputs that hold secrets with `data-private`.

Check your changes with `node test.js`.

Third-party code in `static/vendor/`: pdf-lib, js-yaml, marked, jsdiff, SheetJS (xlsx mini), qrcode-generator, sql-formatter, KaTeX, cronstrue, @faker-js/faker (MIT, Apache-2.0 or BSD-3-Clause; see `static/vendor/LICENSES.txt`).

## License

[MIT](LICENSE)

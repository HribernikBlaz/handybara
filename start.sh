#!/bin/sh
# Starts Handybara on Linux and Mac. The first run installs what is missing: uv (into .bin), Python and the packages (into .venv).
cd "$(dirname "$0")" || exit 1

stop() { echo; echo "$1"; if [ -t 0 ]; then printf 'Press Enter to close. '; read -r _; fi; exit 1; }

uv=$(command -v uv || echo .bin/uv)
if [ ! -x "$uv" ]; then
  echo 'First start: getting everything ready. This can take a few minutes.'
  url=https://astral.sh/uv/install.sh
  mkdir -p .bin
  if command -v curl >/dev/null; then curl -LsSf "$url" -o .bin/uv-install.sh; else wget -qO .bin/uv-install.sh "$url"; fi || stop 'Download failed. Are you online?'
  UV_UNMANAGED_INSTALL="$PWD/.bin" sh .bin/uv-install.sh || stop 'Could not install uv.'
fi
[ -x .venv/bin/python ] || "$uv" venv --python 3.13 .venv || stop 'Could not install Python.'
"$uv" pip install --python .venv/bin/python -r requirements.txt || stop 'Could not install the packages. Are you online?'

# LibreOffice is only needed for Word -> PDF, so ask once instead of forcing a large install.
if [ -t 0 ] && [ ! -e .bin/no-libreoffice ] && ! command -v soffice >/dev/null && ! command -v libreoffice >/dev/null && [ ! -d /Applications/LibreOffice.app ]; then
  if command -v brew >/dev/null; then install='brew install --cask libreoffice'
  elif command -v apt-get >/dev/null; then install='sudo apt-get install -y libreoffice-writer'
  elif command -v dnf >/dev/null; then install='sudo dnf install -y libreoffice-writer'
  else install=''; fi
  if [ -z "$install" ]; then echo 'Word -> PDF needs LibreOffice: https://www.libreoffice.org'
  else
    printf 'Word -> PDF needs LibreOffice (a large download). Install it now? [Y/n] '; read -r answer
    case $answer in
      [Nn]*) mkdir -p .bin; touch .bin/no-libreoffice ;;
      *) $install || echo 'LibreOffice was not installed. Everything except Word -> PDF works without it.' ;;
    esac
  fi
fi

trap 'exit 0' INT # Ctrl+C is a normal way to stop
echo 'Handybara is running. Keep this window open, close it to stop.'
.venv/bin/python app.py || stop 'Handybara stopped with an error.'

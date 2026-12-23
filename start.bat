@echo off
rem Starts Handybara on Windows. The first run installs what is missing: uv (into .bin), Python and the packages (into .venv).
setlocal
cd /d "%~dp0"
title Handybara
if not exist .bin mkdir .bin

set "UV=uv"
where uv >nul 2>nul && goto packages
set "UV=%~dp0.bin\uv.exe"
if exist "%UV%" goto packages
echo First start: getting everything ready. This can take a few minutes.
set "UV_UNMANAGED_INSTALL=%~dp0.bin"
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://astral.sh/uv/install.ps1 | iex"
if not exist "%UV%" goto failed

:packages
if exist ".venv\Scripts\python.exe" goto install
"%UV%" venv --python 3.13 .venv
if errorlevel 1 goto failed
:install
"%UV%" pip install --python ".venv\Scripts\python.exe" -r requirements.txt
if errorlevel 1 goto failed

rem LibreOffice is only needed for Word to PDF, so ask once instead of forcing a large install.
if exist .bin\no-libreoffice goto run
if exist "%ProgramFiles%\LibreOffice\program\soffice.exe" goto run
where soffice >nul 2>nul && goto run
where winget >nul 2>nul || goto run
choice /c YN /m "Word to PDF needs LibreOffice (a large download). Install it now"
if errorlevel 2 goto no_libreoffice
winget install -e --id TheDocumentFoundation.LibreOffice --accept-package-agreements --accept-source-agreements
goto run
:no_libreoffice
echo no> .bin\no-libreoffice

:run
echo Handybara is running. Keep this window open, close it to stop.
".venv\Scripts\python.exe" app.py
if errorlevel 1 goto failed
exit /b 0

:failed
echo.
echo Something went wrong. Check your internet connection and the messages above, then try again.
pause
exit /b 1

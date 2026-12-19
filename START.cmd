@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.12 or newer from https://nodejs.org/
  pause
  exit /b 1
)
set "PORT="
set "VITE_USE_MOCKS=true"
echo Starting LibraryHub...
echo Keep this window open. Press Ctrl+C to stop.
node scripts/demo.js --open
if errorlevel 1 pause

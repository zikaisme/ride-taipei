@echo off
setlocal
cd /d "%~dp0"
set "TAIPEI_NODE=node"
where node >nul 2>nul
if errorlevel 1 set "TAIPEI_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%TAIPEI_NODE%" -e "process.exit(+process.versions.node.split('.')[0] >= 20 ? 0 : 1)" >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 20 or newer for live data. Opening the online edition.
  start "" "https://zikaisme.github.io/ride-taipei/"
  pause
  exit /b 1
)
echo Open http://127.0.0.1:8765/ - press Ctrl+C to stop.
"%TAIPEI_NODE%" server.mjs --open
if errorlevel 1 pause

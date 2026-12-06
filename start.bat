@echo off
rem Serves the app on http://127.0.0.1:8791 and opens it. Needs Python (py launcher or python on PATH).
cd /d "%~dp0web"
start "" http://127.0.0.1:8791/
where py >nul 2>nul && (py -m http.server 8791 --bind 127.0.0.1) || (python -m http.server 8791 --bind 127.0.0.1)

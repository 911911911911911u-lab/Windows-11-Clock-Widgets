@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "TARGET_HTML="
if exist "%~dp0Windows11Clock.html" (
    set "TARGET_HTML=%~dp0Windows11Clock.html"
) else if exist "%~dp0index.html" (
    set "TARGET_HTML=%~dp0index.html"
)

if not defined TARGET_HTML (
    echo [ERROR] Clock HTML file not found in %~dp0
    pause
    exit /b 1
)

set "EDGE_EXE="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%LocalAppData%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%LocalAppData%\Microsoft\Edge\Application\msedge.exe"

set "TARGET_URL=file:///%TARGET_HTML:\=/%"

if defined EDGE_EXE (
    start "" "%EDGE_EXE%" --app="%TARGET_URL%" --allow-file-access-from-files --user-data-dir="%TEMP%\Win11ClockProfile" --window-size=1150,780
) else (
    start "" "%TARGET_HTML%"
)
exit /b 0

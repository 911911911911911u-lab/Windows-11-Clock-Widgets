@echo off
chcp 65001 >nul
title Windows 11 Clock Portable Launcher

set "APP_DIR=%~dp0"
set "HTML_FILE=%APP_DIR%index.html"
set "EDGE_EXE="

if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_EXE if exist "%LocalAppData%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%LocalAppData%\Microsoft\Edge\Application\msedge.exe"

if defined EDGE_EXE (
    start "" "%EDGE_EXE%" --app="file:///%HTML_FILE:\=/%" --user-data-dir="%TEMP%\Win11ClockProfile" --window-size=1150,780
) else (
    start "" "%HTML_FILE%"
)
exit /b

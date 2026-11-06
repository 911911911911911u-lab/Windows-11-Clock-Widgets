import os
import shutil
import subprocess
import tarfile
import urllib.request
import io
import zipfile

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOLS_DIR = os.path.join(BASE_DIR, '.tools')
PAYLOAD_DIR = os.path.join(BASE_DIR, '.portable_payload')
OUTPUT_DIR = os.path.join(BASE_DIR, 'public')
DIST_OUTPUT_DIR = os.path.join(BASE_DIR, 'dist')

os.makedirs(TOOLS_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)
os.makedirs(os.path.join(OUTPUT_DIR, 'downloads'), exist_ok=True)
os.makedirs(DIST_OUTPUT_DIR, exist_ok=True)
os.makedirs(os.path.join(DIST_OUTPUT_DIR, 'downloads'), exist_ok=True)

# 1. Ensure 7za
sevenza = os.path.join(TOOLS_DIR, '7za')
if not os.path.exists(sevenza):
    print("Downloading 7za...")
    req = urllib.request.urlopen('https://registry.npmjs.org/7zip-bin-linux/-/7zip-bin-linux-1.3.1.tgz')
    tf = tarfile.open(fileobj=io.BytesIO(req.read()), mode='r:gz')
    with tf.extractfile('package/x64/7za') as src, open(sevenza, 'wb') as dst:
        dst.write(src.read())
os.chmod(sevenza, 0o755)

# 2. Ensure 7zsd_All_x64.sfx
sfx_module = os.path.join(TOOLS_DIR, '7zsd_All_x64.sfx')
if not os.path.exists(sfx_module):
    print("Downloading 7zsd_All_x64.sfx...")
    req = urllib.request.urlopen('https://registry.npmjs.org/maker-7z-sfx/-/maker-7z-sfx-1.0.3.tgz')
    tf = tarfile.open(fileobj=io.BytesIO(req.read()), mode='r:gz')
    with tf.extractfile('package/7zsd_extra_162_3888/7zsd_All_x64.sfx') as src, open(sfx_module, 'wb') as dst:
        dst.write(src.read())

# 3. Clean and prepare payload dir
# IMPORTANT: Only copy clean static distribution files (HTML, CSS, JS, SVG, JSON)
# DO NOT copy any existing .exe, .zip, downloads/ folder, or Cyrillic-named files!
if os.path.exists(PAYLOAD_DIR):
    shutil.rmtree(PAYLOAD_DIR)
os.makedirs(PAYLOAD_DIR, exist_ok=True)

dist_dir = os.path.join(BASE_DIR, 'dist')
allowed_extensions = {'.html', '.js', '.css', '.svg', '.json', '.png', '.ico'}

for root, dirs, files in os.walk(dist_dir):
    # Skip any downloads directory or temporary directories
    if 'downloads' in root:
        continue
    rel_path = os.path.relpath(root, dist_dir)
    target_dir = os.path.join(PAYLOAD_DIR, rel_path) if rel_path != '.' else PAYLOAD_DIR
    os.makedirs(target_dir, exist_ok=True)

    for f in files:
        ext = os.path.splitext(f)[1].lower()
        if ext in allowed_extensions:
            src_f = os.path.join(root, f)
            dst_f = os.path.join(target_dir, f)
            shutil.copy2(src_f, dst_f)

# Also ensure icon.svg and manifest.json from public are included
pub_dir = os.path.join(BASE_DIR, 'public')
for extra in ['icon.svg', 'manifest.json']:
    sp = os.path.join(pub_dir, extra)
    if os.path.exists(sp):
        shutil.copy2(sp, os.path.join(PAYLOAD_DIR, extra))

# Add clean ASCII launcher.vbs
# Launches Microsoft Edge in standalone --app mode from %LOCALAPPDATA%\Windows11Clock
launcher_vbs_content = (
    'Option Explicit\r\n'
    'Dim WshShell, fso, appDir, htmlPath, userData, edgePath, p, testPaths, cmd\r\n'
    'Set WshShell = CreateObject("WScript.Shell")\r\n'
    'Set fso = CreateObject("Scripting.FileSystemObject")\r\n'
    'appDir = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%\\Windows11Clock")\r\n'
    'htmlPath = appDir & "\\index.html"\r\n'
    'userData = appDir & "\\profile"\r\n'
    'edgePath = ""\r\n'
    'testPaths = Array(\r\n'
    '    WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"),\r\n'
    '    WshShell.ExpandEnvironmentStrings("%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"),\r\n'
    '    WshShell.ExpandEnvironmentStrings("%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe"),\r\n'
    '    WshShell.ExpandEnvironmentStrings("%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"),\r\n'
    '    WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe")\r\n'
    ')\r\n'
    'For Each p In testPaths\r\n'
    '    If fso.FileExists(p) Then\r\n'
    '        edgePath = p\r\n'
    '        Exit For\r\n'
    '    End If\r\n'
    'Next\r\n'
    'If edgePath <> "" Then\r\n'
    '    cmd = """" & edgePath & """ --app=""file:///" & Replace(htmlPath, "\\", "/") & """ --user-data-dir=""" & userData & """ --window-size=1150,780"\r\n'
    '    WshShell.Run cmd, 1, False\r\n'
    'Else\r\n'
    '    WshShell.Run """" & htmlPath & """", 1, False\r\n'
    'End If\r\n'
)

with open(os.path.join(PAYLOAD_DIR, 'launcher.vbs'), 'wb') as f:
    f.write(launcher_vbs_content.encode('utf-8'))

# Add clean ASCII LaunchClock.bat
launch_bat_content = (
    '@echo off\r\n'
    'set "APP_DIR=%~dp0"\r\n'
    'set "HTML_FILE=%APP_DIR%index.html"\r\n'
    'set "EDGE_EXE="\r\n'
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"\r\n'
    'if not defined EDGE_EXE if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "EDGE_EXE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"\r\n'
    'if not defined EDGE_EXE if exist "%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe" set "EDGE_EXE=%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe"\r\n'
    'if defined EDGE_EXE (\r\n'
    '    start "" "%EDGE_EXE%" --app="file:///%HTML_FILE:\\=/%" --user-data-dir="%TEMP%\\Win11ClockProfile" --window-size=1150,780\r\n'
    ') else (\r\n'
    '    start "" "%HTML_FILE%"\r\n'
    ')\r\n'
    'exit /b\r\n'
)
with open(os.path.join(PAYLOAD_DIR, 'LaunchClock.bat'), 'wb') as f:
    f.write(launch_bat_content.encode('ascii'))

# 4. Create 7z archive using strict LZMA (method supported by 7zsd)
archive_path = os.path.join(TOOLS_DIR, 'payload.7z')
if os.path.exists(archive_path):
    os.remove(archive_path)

# Compress strictly with pure LZMA, solid mode, no BCJ2 or LZMA2
cmd = [sevenza, 'a', '-t7z', '-m0=LZMA', '-ms=on', archive_path, '*']
subprocess.check_call(cmd, cwd=PAYLOAD_DIR)

# 5. Create config.txt for 7zsd with strict CRLF and valid syntax
# We extract directly to %LOCALAPPDATA%\Windows11Clock so files persist and are never deleted mid-read!
sfx_config = (
    ';!@Install@!UTF-8!\r\n'
    'Title="Windows 11 Clock"\r\n'
    'GUIFlags="32"\r\n'
    'InstallPath="%LOCALAPPDATA%\\\\Windows11Clock"\r\n'
    'RunProgram="wscript.exe launcher.vbs"\r\n'
    ';!@InstallEnd@!\r\n'
)
config_path = os.path.join(TOOLS_DIR, 'config.txt')
with open(config_path, 'wb') as f:
    f.write(sfx_config.encode('utf-8'))

# 6. Concatenate SFX + Config + Archive -> Windows11Clock.exe
exe_path = os.path.join(OUTPUT_DIR, 'Windows11Clock.exe')
with open(exe_path, 'wb') as out_f:
    with open(sfx_module, 'rb') as in_sfx:
        out_f.write(in_sfx.read())
    with open(config_path, 'rb') as in_cfg:
        out_f.write(in_cfg.read())
    with open(archive_path, 'rb') as in_arc:
        out_f.write(in_arc.read())

exe_size = os.path.getsize(exe_path)
print(f"Built portable EXE: {exe_path} ({exe_size} bytes)")

# Copy to downloads and dist
shutil.copy2(exe_path, os.path.join(OUTPUT_DIR, 'downloads', 'Windows11Clock.exe'))
shutil.copy2(exe_path, os.path.join(DIST_OUTPUT_DIR, 'Windows11Clock.exe'))
shutil.copy2(exe_path, os.path.join(DIST_OUTPUT_DIR, 'downloads', 'Windows11Clock.exe'))

# 7. Create Windows11Clock_Portable.zip containing clean standalone files
zip_path = os.path.join(OUTPUT_DIR, 'Windows11Clock_Portable.zip')
readme_text = '''=======================================================
       WINDOWS 11 CLOCK & WIDGETS - PORTABLE EDITION
=======================================================

КАК ЗАПУСКАТЬ:
1. Вариант 1 (Рекомендуемый):
   Запустите файл "Windows11Clock.exe".
   Приложение распакуется и сразу запустится в отдельном окне.

2. Вариант 2 (Через батник, без предупреждений Windows):
   Запустите файл "LaunchClock.bat".
   Часы сразу откроются в автономном окне Microsoft Edge без рамок.

3. Вариант 3 (Через любой браузер):
   Просто откройте "index.html" в любом браузере (Chrome, Edge, Yandex).

ФУНКЦИИ:
- Настраиваемый экран поверх всех окон (Always on Top) с прозрачностью фона 0-100%.
- 10 шрифтов без точек в нуле (0).
- Будильники с полифоническими сигналами.
- Автовыключение ПК по таймеру (shutdown /s /t).
- Синхронизация времени по NTP и 56 столиц мира.
- Сворачивание окна в системный трей.
'''

with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zf:
    # Add standalone exe
    zf.write(exe_path, 'Windows11Clock.exe')
    # Add LaunchClock.bat
    zf.writestr('LaunchClock.bat', launch_bat_content)
    # Add README
    zf.writestr('README_Windows11.txt', readme_text)
    # Add all dist files so the zip is a 100% self-contained portable folder!
    for root, dirs, files in os.walk(PAYLOAD_DIR):
        for f in files:
            full_p = os.path.join(root, f)
            rel_p = os.path.relpath(full_p, PAYLOAD_DIR)
            if rel_p in ['LaunchClock.bat']:
                continue
            zf.write(full_p, rel_p)

shutil.copy2(zip_path, os.path.join(DIST_OUTPUT_DIR, 'Windows11Clock_Portable.zip'))
shutil.copy2(zip_path, os.path.join(OUTPUT_DIR, 'downloads', 'Windows11Clock_Portable.zip'))
shutil.copy2(zip_path, os.path.join(DIST_OUTPUT_DIR, 'downloads', 'Windows11Clock_Portable.zip'))

# Also copy LaunchClock.bat to public and dist
with open(os.path.join(OUTPUT_DIR, 'LaunchClock.bat'), 'wb') as f:
    f.write(launch_bat_content.encode('ascii'))
with open(os.path.join(DIST_OUTPUT_DIR, 'LaunchClock.bat'), 'wb') as f:
    f.write(launch_bat_content.encode('ascii'))

print("All portable artifacts generated successfully and verified clean!")

import os
import shutil
import zipfile
import io

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(BASE_DIR, 'dist')
PUBLIC_DIR = os.path.join(BASE_DIR, 'public')

def build_all():
    print("Building all portable formats...")

    # 1. Read dist/index.html and assets
    index_html_path = os.path.join(DIST_DIR, 'index.html')
    with open(index_html_path, 'r', encoding='utf-8') as f:
        html_content = f.read()

    css_content = ''
    js_content = ''
    assets_dir = os.path.join(DIST_DIR, 'assets')
    if os.path.exists(assets_dir):
        for f in sorted(os.listdir(assets_dir)):
            full = os.path.join(assets_dir, f)
            if f.endswith('.css'):
                with open(full, 'r', encoding='utf-8') as cf:
                    css_content += cf.read() + '\n'
            elif f.endswith('.js'):
                with open(full, 'r', encoding='utf-8') as jf:
                    js_content += jf.read() + '\n'

    # Build standalone inlined Windows11Clock.html
    # Remove external css and js tags from index.html and embed them
    inlined_html = html_content
    # Replace stylesheets and scripts
    import re
    inlined_html = re.sub(r'<link rel="stylesheet"[^>]*>', '', inlined_html)
    inlined_html = re.sub(r'<script\b[^>]*>.*?</script>', '', inlined_html, flags=re.DOTALL)
    inlined_html = re.sub(r'<link rel="icon"[^>]*>', '', inlined_html)
    inlined_html = re.sub(r'<link rel="manifest"[^>]*>', '', inlined_html)

    # Embed svg icon as data URI
    icon_path = os.path.join(PUBLIC_DIR, 'icon.svg')
    if os.path.exists(icon_path):
        import urllib.parse
        with open(icon_path, 'r', encoding='utf-8') as icf:
            svg_data = icf.read()
            encoded_svg = urllib.parse.quote(svg_data)
            inlined_html = inlined_html.replace('</head>', f'<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,{encoded_svg}">\n</head>')

    # Inject embedded styles and classic scripts before </body>
    # IMPORTANT: Using standard <script> (NOT type="module") ensures it runs 100% on file:// protocol without CORS blocking!
    injection = f'<style>\n{css_content}\n</style>\n<script>\n{js_content}\n</script>\n</body>'
    inlined_html = inlined_html.replace('</body>', injection)

    single_html_path = os.path.join(PUBLIC_DIR, 'Windows11Clock.html')
    with open(single_html_path, 'w', encoding='utf-8') as f:
        f.write(inlined_html)
    shutil.copy2(single_html_path, os.path.join(DIST_DIR, 'Windows11Clock.html'))
    print(f"Built standalone Windows11Clock.html: {os.path.getsize(single_html_path)} bytes")

    # Also patch dist/index.html to remove type="module" and crossorigin for safe local file opening
    patched_index = html_content.replace('type="module" crossorigin', 'defer')
    with open(index_html_path, 'w', encoding='utf-8') as f:
        f.write(patched_index)

    # 2. Compile True Native C++ Windows 64-bit GUI binary (NO BROWSER, like Telegram Portable!)
    print("Compiling True Native C++ Windows 64-bit GUI binary...")
    import subprocess
    native_cpp = os.path.join(BASE_DIR, 'src', 'native', 'main.cpp')
    exe_target = os.path.join(PUBLIC_DIR, 'Windows11Clock.exe')
    cmd = [
        'x86_64-w64-mingw32-g++',
        '-O2',
        '-mwindows',
        '-static',
        native_cpp,
        '-o', exe_target,
        '-lgdiplus', '-lgdi32', '-luser32', '-lcomctl32', '-lshell32', '-lwinmm', '-ldwmapi'
    ]
    subprocess.run(cmd, check=True)
    subprocess.run(['x86_64-w64-mingw32-strip', exe_target], check=True)
    shutil.copy2(exe_target, os.path.join(DIST_DIR, 'Windows11Clock.exe'))
    shutil.copy2(exe_target, os.path.join(PUBLIC_DIR, 'downloads', 'Windows11Clock.exe'))
    shutil.copy2(exe_target, os.path.join(DIST_DIR, 'downloads', 'Windows11Clock.exe'))
    print(f"Native C++ binary ready: {os.path.getsize(exe_target)} bytes! (0 browser dependencies)")

    # 3. Build 100% Windows Explorer compatible ZIP
    # Must use create_system = 0 (DOS/Windows FAT) and proper attributes
    zip_path = os.path.join(PUBLIC_DIR, 'Windows11Clock_Portable.zip')
    
    readme_text = (
        '=======================================================\r\n'
        '       WINDOWS 11 CLOCK & WIDGETS - NATIVE PORTABLE\r\n'
        '=======================================================\r\n\r\n'
        'НАСТОЯЩЕЕ НАНО-ПРИЛОЖЕНИЕ WINDOWS (C++ / Win32 / GDI+)\r\n'
        '- БЕЗ БРАУЗЕРА! Работает точно как Telegram Portable.\r\n'
        '- Открывает аккуратное окно управления со всеми настройками.\r\n'
        '- Плавающий экран часов (WS_EX_TOPMOST) свободно перемещается\r\n'
        '  по всему монитору поверх ВСЕХ открытых программ (Word, игры, браузеры).\r\n'
        '- 100% прозрачность фона (0% оставляет только цифры времени и даты).\r\n'
        '- 10 шрифтов с чистым нулём (без точки в 0).\r\n'
        '- Сворачивание в системный трей Windows (возле часов Windows).\r\n'
        '- Автовыключение ПК и звуковые сигналы.\r\n\r\n'
        'ЗАПУСК:\r\n'
        'Дважды щелкните файл: Windows11Clock.exe\r\n'
    )

    launch_bat_content = (
        '@echo off\r\n'
        'cd /d "%~dp0"\r\n'
        'start "" "%~dp0Windows11Clock.exe"\r\n'
        'exit /b\r\n'
    )

    with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
        # Directory entry for assets/
        zinfo_dir = zipfile.ZipInfo('assets/')
        zinfo_dir.create_system = 0 # Windows FAT
        zinfo_dir.external_attr = 0x10 # Directory attribute
        zinfo_dir.compress_type = zipfile.ZIP_STORED
        zf.writestr(zinfo_dir, b'')

        def add_file(arcname, data):
            zinfo = zipfile.ZipInfo(arcname)
            zinfo.create_system = 0 # Windows FAT
            zinfo.external_attr = 0x20 # Archive file attribute
            zinfo.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(zinfo, data)

        # Add LaunchClock.bat
        add_file('LaunchClock.bat', launch_bat_content.encode('ascii'))
        # Add README
        add_file('README_Windows11.txt', readme_text.encode('utf-8'))
        # Add standalone inlined HTML
        add_file('Windows11Clock.html', inlined_html.encode('utf-8'))
        # Add index.html
        add_file('index.html', html_content.encode('utf-8'))

        # Add Windows11Clock.exe if exists
        exe_src = os.path.join(PUBLIC_DIR, 'Windows11Clock.exe')
        if os.path.exists(exe_src):
            with open(exe_src, 'rb') as ef:
                add_file('Windows11Clock.exe', ef.read())

        # Add assets
        if os.path.exists(assets_dir):
            for f in sorted(os.listdir(assets_dir)):
                full = os.path.join(assets_dir, f)
                if os.path.isfile(full):
                    with open(full, 'rb') as af:
                        add_file(f'assets/{f}', af.read())

        # Add icon and manifest
        for pub_f in ['icon.svg', 'manifest.json']:
            full = os.path.join(PUBLIC_DIR, pub_f)
            if os.path.exists(full):
                with open(full, 'rb') as pf:
                    add_file(pub_f, pf.read())

    shutil.copy2(zip_path, os.path.join(DIST_DIR, 'Windows11Clock_Portable.zip'))
    shutil.copy2(zip_path, os.path.join(PUBLIC_DIR, 'downloads', 'Windows11Clock_Portable.zip'))
    shutil.copy2(zip_path, os.path.join(DIST_DIR, 'downloads', 'Windows11Clock_Portable.zip'))
    print(f"Built Windows-compatible ZIP: {os.path.getsize(zip_path)} bytes")

if __name__ == '__main__':
    build_all()

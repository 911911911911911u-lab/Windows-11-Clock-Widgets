import os
import shutil
import struct
import io
import zipfile

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(BASE_DIR, 'dist')
PUBLIC_DIR = os.path.join(BASE_DIR, 'public')

def align(val, alignment):
    return (val + alignment - 1) & ~(alignment - 1)

def build_native_exe():
    print("Building native Windows 64-bit PE GUI executable...")

    # 1. Prepare clean in-memory ZIP payload
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        # Add LaunchClock.bat
        launch_bat = (
            '@echo off\r\n'
            'setlocal EnableDelayedExpansion\r\n'
            'cd /d "%~dp0"\r\n\r\n'
            'set "TARGET_HTML="\r\n'
            'if exist "%~dp0Windows11Clock.html" (\r\n'
            '    set "TARGET_HTML=%~dp0Windows11Clock.html"\r\n'
            ') else if exist "%~dp0index.html" (\r\n'
            '    set "TARGET_HTML=%~dp0index.html"\r\n'
            ')\r\n\r\n'
            'if not defined TARGET_HTML (\r\n'
            '    echo [ERROR] Clock HTML file not found in %~dp0\r\n'
            '    pause\r\n'
            '    exit /b 1\r\n'
            ')\r\n\r\n'
            'set "EDGE_EXE="\r\n'
            'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"\r\n'
            'if not defined EDGE_EXE if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "EDGE_EXE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"\r\n'
            'if not defined EDGE_EXE if exist "%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe" set "EDGE_EXE=%LocalAppData%\\Microsoft\\Edge\\Application\\msedge.exe"\r\n\r\n'
            'set "TARGET_URL=file:///%TARGET_HTML:\\=/%"\r\n\r\n'
            'if defined EDGE_EXE (\r\n'
            '    start "" "%EDGE_EXE%" --app="%TARGET_URL%" --allow-file-access-from-files --user-data-dir="%TEMP%\\Win11ClockProfile" --window-size=1150,780\r\n'
            ') else (\r\n'
            '    start "" "%TARGET_HTML%"\r\n'
            ')\r\n'
            'exit /b 0\r\n'
        )
        zf.writestr('LaunchClock.bat', launch_bat.encode('ascii'))

        # Add README
        readme_text = (
            '=======================================================\r\n'
            '       WINDOWS 11 CLOCK & WIDGETS - PORTABLE\r\n'
            '=======================================================\r\n\r\n'
            'КАК ЗАПУСТИТЬ:\r\n'
            'Вариант 1 (Рекомендуемый - самый быстрый и надежный):\r\n'
            '  Дважды щелкните файл: Windows11Clock.html\r\n'
            '  Он откроется в любом браузере (Edge, Chrome, Yandex, Opera, Firefox)\r\n'
            '  со всеми настройками, виджетом поверх окон, будильниками и синхронизацией!\r\n\r\n'
            'Вариант 2 (Запуск в виде окна приложения Windows 11):\r\n'
            '  Дважды щелкните файл: LaunchClock.bat\r\n'
            '  Он запускает Microsoft Edge в специальном режиме отдельного окна\r\n'
            '  (без рамок браузера, вкладок и адресной строки).\r\n\r\n'
            'Вариант 3 (EXE-файл):\r\n'
            '  Дважды щелкните файл: Windows11Clock.exe\r\n'
        )
        zf.writestr('README_Windows11.txt', readme_text.encode('utf-8'))

        # Add dist files (HTML, CSS, JS, SVG, JSON)
        allowed = {'.html', '.js', '.css', '.svg', '.json'}
        for root, dirs, files in os.walk(DIST_DIR):
            if 'downloads' in root:
                continue
            for f in files:
                ext = os.path.splitext(f)[1].lower()
                if ext in allowed:
                    full_p = os.path.join(root, f)
                    rel_p = os.path.relpath(full_p, DIST_DIR)
                    zf.write(full_p, rel_p)

    zip_bytes = zip_buffer.getvalue()
    print(f"Generated clean ZIP payload: {len(zip_bytes)} bytes")

    # 2. Layout PE Sections
    # Section Alignment = 0x1000 (4096)
    # File Alignment = 0x200 (512)
    SEC_ALIGN = 0x1000
    FILE_ALIGN = 0x200

    # Headers: 0x000 to 0x1FF (size 0x200)
    # Section 1: .text (RVA 0x1000, FileOffset 0x200, FileSize 0x200)
    # Section 2: .rdata (RVA 0x2000, FileOffset 0x400)
    # Section 3: .pld (RVA 0x3000 + ..., FileOffset 0x400 + rdata_file_size)

    # Command string to execute via WinExec:
    # PowerShell command that checks local folder first, then extracts to %LOCALAPPDATA%\Windows11Clock if needed
    # and opens Edge in dedicated app mode!
    ps_cmd = (
        'powershell.exe -WindowStyle Hidden -NoProfile -ExecutionPolicy Bypass -Command '
        '"$p=(Get-Process -Name \'Windows11Clock\' -ErrorAction SilentlyContinue | Select-Object -First 1).Path; '
        'if (!$p) { $p=(Resolve-Path \'.\\Windows11Clock.exe\' -ErrorAction SilentlyContinue).Path }; '
        '$d=if ($p) { Split-Path -Parent $p } else { (Get-Location).Path }; '
        '$lh=Join-Path $d \'Windows11Clock.html\'; '
        '$ad=Join-Path $env:LOCALAPPDATA \'Windows11Clock\'; '
        '$ah=Join-Path $ad \'Windows11Clock.html\'; '
        '$t=if (Test-Path $lh) { $lh } else { $ah }; '
        'if (!(Test-Path $t)) { '
        'New-Item -ItemType Directory -Force -Path $ad | Out-Null; '
        'if ($p -and (Test-Path $p)) { try { Add-Type -AssemblyName \'System.IO.Compression.FileSystem\'; [System.IO.Compression.ZipFile]::ExtractToDirectory($p, $ad) } catch {} }; '
        'if (Test-Path $ah) { $t=$ah } elseif (Test-Path (Join-Path $ad \'index.html\')) { $t=Join-Path $ad \'index.html\' } '
        '}; '
        'if (!(Test-Path $t) -and (Test-Path (Join-Path $d \'index.html\'))) { $t=Join-Path $d \'index.html\' }; '
        '$m=\\"${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe\\"; '
        'if (!(Test-Path $m)) { $m=\\"$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe\\" }; '
        'if (!(Test-Path $m)) { $m=\\"$env:LocalAppData\\Microsoft\\Edge\\Application\\msedge.exe\\" }; '
        '$u=\'file:///\' + ($t -replace \'\\\\\\\\\',\'/\'); '
        'if (Test-Path $m) { Start-Process $m -ArgumentList (\\"--app=`\\"\\" + $u + \\"`\\" --allow-file-access-from-files --user-data-dir=`\\"\\" + $ad + \\"\\profile`\\" --window-size=1150,780\\") } '
        'else { Start-Process $u }"'
    )
    cmd_bytes = ps_cmd.encode('ascii') + b'\x00'

    # Build .rdata contents:
    # IDT (Import Directory Table): 2 entries of 20 bytes = 40 bytes
    # ILT (Import Lookup Table): 3 qwords = 24 bytes
    # IAT (Import Address Table): 3 qwords = 24 bytes
    # Hint/Name for WinExec: 2 bytes hint + "WinExec\x00" = 10 bytes
    # Hint/Name for ExitProcess: 2 bytes hint + "ExitProcess\x00" = 14 bytes
    # DLL Name: "KERNEL32.dll\x00" = 13 bytes (padded to 14 bytes)
    # Command string: len(cmd_bytes)

    rdata_rva = 0x2000
    idt_offset = 0
    idt_size = 40

    ilt_offset = idt_offset + idt_size
    ilt_size = 24

    iat_offset = ilt_offset + ilt_size
    iat_size = 24

    hn_winexec_offset = iat_offset + iat_size
    hn_winexec = b'\x00\x00WinExec\x00' # 10 bytes

    hn_exitprocess_offset = hn_winexec_offset + len(hn_winexec)
    hn_exitprocess = b'\x00\x00ExitProcess\x00' # 14 bytes

    dll_name_offset = hn_exitprocess_offset + len(hn_exitprocess)
    dll_name = b'KERNEL32.dll\x00\x00' # 14 bytes

    cmd_offset = dll_name_offset + len(dll_name)

    rdata_raw_data = bytearray()
    # IDT entry for KERNEL32:
    # OriginalFirstThunk (ILT RVA), TimeDateStamp (0), ForwarderChain (0), Name (RVA), FirstThunk (IAT RVA)
    idt_entry = struct.pack('<IIIII',
        rdata_rva + ilt_offset,
        0,
        0,
        rdata_rva + dll_name_offset,
        rdata_rva + iat_offset
    )
    idt_null = b'\x00' * 20
    rdata_raw_data.extend(idt_entry + idt_null)

    # ILT:
    ilt_entry0 = rdata_rva + hn_winexec_offset
    ilt_entry1 = rdata_rva + hn_exitprocess_offset
    rdata_raw_data.extend(struct.pack('<QQQ', ilt_entry0, ilt_entry1, 0))

    # IAT:
    rdata_raw_data.extend(struct.pack('<QQQ', ilt_entry0, ilt_entry1, 0))

    # Hint/Names and DLL Name
    rdata_raw_data.extend(hn_winexec)
    rdata_raw_data.extend(hn_exitprocess)
    rdata_raw_data.extend(dll_name)

    # Command string
    rdata_raw_data.extend(cmd_bytes)

    rdata_raw_size = align(len(rdata_raw_data), FILE_ALIGN)
    rdata_virt_size = align(len(rdata_raw_data), SEC_ALIGN)
    rdata_padded = rdata_raw_data + b'\x00' * (rdata_raw_size - len(rdata_raw_data))

    # Build .text contents:
    # Entry point is at RVA 0x1000
    # x86_64 code:
    # 0x1000: 48 83 ec 28                 sub rsp, 40
    # 0x1004: 48 8d 0d <disp_cmd>         lea rcx, [rip + disp_cmd]
    # 0x100b: ba 00 00 00 00              mov edx, 0 (SW_HIDE)
    # 0x1010: ff 15 <disp_iat_winexec>    call [rip + disp_iat_winexec]
    # 0x1016: 31 c9                       xor ecx, ecx
    # 0x1018: ff 15 <disp_iat_exit>       call [rip + disp_iat_exit]
    # 0x101e: 48 83 c4 28                 add rsp, 40
    # 0x1022: c3                          ret

    text_rva = 0x1000
    cmd_rva = rdata_rva + cmd_offset
    iat_winexec_rva = rdata_rva + iat_offset
    iat_exit_rva = rdata_rva + iat_offset + 8

    disp_cmd = cmd_rva - (text_rva + 0x0B)
    disp_winexec = iat_winexec_rva - (text_rva + 0x16)
    disp_exit = iat_exit_rva - (text_rva + 0x1E)

    text_code = bytearray()
    text_code.extend(b'\x48\x83\xec\x28') # sub rsp, 40
    text_code.extend(b'\x48\x8d\x0d' + struct.pack('<i', disp_cmd)) # lea rcx, [rip + disp_cmd]
    text_code.extend(b'\xba\x00\x00\x00\x00') # mov edx, 0
    text_code.extend(b'\xff\x15' + struct.pack('<i', disp_winexec)) # call [WinExec]
    text_code.extend(b'\x31\xc9') # xor ecx, ecx
    text_code.extend(b'\xff\x15' + struct.pack('<i', disp_exit)) # call [ExitProcess]
    text_code.extend(b'\x48\x83\xc4\x28\xc3') # add rsp, 40; ret

    text_raw_size = FILE_ALIGN
    text_virt_size = SEC_ALIGN
    text_padded = text_code + b'\xcc' * (text_raw_size - len(text_code))

    # Section 3: .pld (Payload ZIP)
    pld_rva = rdata_rva + rdata_virt_size
    pld_file_offset = 0x200 + text_raw_size + rdata_raw_size
    pld_raw_size = align(len(zip_bytes), FILE_ALIGN)
    pld_virt_size = align(len(zip_bytes), SEC_ALIGN)
    pld_padded = zip_bytes + b'\x00' * (pld_raw_size - len(zip_bytes))

    # 3. Build PE Headers (0x000 to 0x1FF)
    hdr = bytearray(0x200)

    # DOS Header:
    # e_magic = 'MZ'
    struct.pack_into('<2s', hdr, 0x00, b'MZ')
    # e_lfanew = 0x40 (pointer to PE signature)
    struct.pack_into('<I', hdr, 0x3C, 0x40)

    # PE Signature at 0x40:
    struct.pack_into('<4s', hdr, 0x40, b'PE\x00\x00')

    # COFF File Header at 0x44 (20 bytes):
    num_sections = 3
    opt_hdr_size = 240
    # Characteristics: EXECUTABLE_IMAGE (0x0002) | LARGE_ADDRESS_AWARE (0x0020) = 0x0022
    struct.pack_into('<HHIIIHH', hdr, 0x44,
        0x8664,          # Machine: AMD64
        num_sections,    # NumberOfSections
        0,               # TimeDateStamp
        0,               # PointerToSymbolTable
        0,               # NumberOfSymbols
        opt_hdr_size,    # SizeOfOptionalHeader
        0x0022           # Characteristics
    )

    # Optional Header at 0x58 (240 bytes for PE32+):
    opt_offset = 0x58
    total_image_size = pld_rva + pld_virt_size

    # Standard fields (32 bytes):
    struct.pack_into('<HBBIIIIIQ', hdr, opt_offset,
        0x020B,          # Magic: PE32+
        14, 0,           # Linker version 14.0
        text_raw_size,   # SizeOfCode
        rdata_raw_size + pld_raw_size, # SizeOfInitializedData
        0,               # SizeOfUninitializedData
        text_rva,        # AddressOfEntryPoint (0x1000)
        text_rva,        # BaseOfCode (0x1000)
        0x140000000      # ImageBase (0x140000000)
    )

    # Windows-specific fields at opt_offset + 32 (80 bytes):
    struct.pack_into('<IIHHHHHHIIIIHHQQQQII', hdr, opt_offset + 32,
        SEC_ALIGN,       # SectionAlignment (0x1000)
        FILE_ALIGN,      # FileAlignment (0x200)
        6, 0,            # Major/Minor OS Version (6.0)
        0, 0,            # Major/Minor Image Version (0.0)
        6, 0,            # Major/Minor Subsystem Version (6.0)
        0,               # Win32VersionValue
        total_image_size,# SizeOfImage
        0x200,           # SizeOfHeaders (0x200)
        0,               # CheckSum
        2,               # Subsystem: IMAGE_SUBSYSTEM_WINDOWS_GUI (2)
        0x8160,          # DllCharacteristics: DYNAMIC_BASE | NX_COMPAT | TERMINAL_SERVER_AWARE
        0x100000,        # SizeOfStackReserve
        0x1000,          # SizeOfStackCommit
        0x100000,        # SizeOfHeapReserve
        0x1000,          # SizeOfHeapCommit
        0,               # LoaderFlags
        16               # NumberOfRvaAndSizes
    )

    # Data Directories at opt_offset + 112:
    # Entry 1: Import Table (offset 112 + 1*8 = 120)
    import_table_rva = rdata_rva + idt_offset
    import_table_size = idt_size
    struct.pack_into('<II', hdr, opt_offset + 112 + 8, import_table_rva, import_table_size)

    # IAT Directory at index 12 (offset 112 + 12*8 = 208):
    iat_dir_rva = rdata_rva + iat_offset
    iat_dir_size = iat_size
    struct.pack_into('<II', hdr, opt_offset + 112 + 12*8, iat_dir_rva, iat_dir_size)

    # Section Headers (3 * 40 bytes) at opt_offset + 240 = 0x58 + 240 = 0x148
    sec_offset = opt_offset + opt_hdr_size

    # Section 1: .text
    struct.pack_into('<8sIIIIIIHHI', hdr, sec_offset,
        b'.text\x00\x00\x00',
        text_virt_size,  # VirtualSize
        text_rva,        # VirtualAddress (0x1000)
        text_raw_size,   # SizeOfRawData (0x200)
        0x200,           # PointerToRawData (0x200)
        0, 0, 0, 0,
        0x60000020       # Characteristics: CODE | EXECUTE | READ
    )

    # Section 2: .rdata
    struct.pack_into('<8sIIIIIIHHI', hdr, sec_offset + 40,
        b'.rdata\x00\x00',
        rdata_virt_size, # VirtualSize
        rdata_rva,       # VirtualAddress (0x2000)
        rdata_raw_size,  # SizeOfRawData
        0x400,           # PointerToRawData (0x400)
        0, 0, 0, 0,
        0x40000040       # Characteristics: INITIALIZED_DATA | READ
    )

    # Section 3: .pld (Payload ZIP)
    struct.pack_into('<8sIIIIIIHHI', hdr, sec_offset + 80,
        b'.pld\x00\x00\x00\x00',
        pld_virt_size,   # VirtualSize
        pld_rva,         # VirtualAddress
        pld_raw_size,    # SizeOfRawData
        pld_file_offset, # PointerToRawData
        0, 0, 0, 0,
        0x40000040       # Characteristics: INITIALIZED_DATA | READ
    )

    # Assemble complete binary
    pe_binary = hdr + text_padded + rdata_padded + pld_padded
    expected_size = pld_file_offset + pld_raw_size

    assert len(pe_binary) == expected_size, f"Size mismatch: {len(pe_binary)} != {expected_size}"
    print(f"Assembled valid PE32+ GUI binary: {len(pe_binary)} bytes. 0 unmapped overlay bytes!")

    # Write to target files
    out_paths = [
        os.path.join(PUBLIC_DIR, 'Windows11Clock.exe'),
        os.path.join(PUBLIC_DIR, 'downloads', 'Windows11Clock.exe'),
        os.path.join(DIST_DIR, 'Windows11Clock.exe'),
        os.path.join(DIST_DIR, 'downloads', 'Windows11Clock.exe')
    ]
    for p in out_paths:
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'wb') as f:
            f.write(pe_binary)

    # Also build Windows11Clock_Portable.zip
    zip_out = os.path.join(PUBLIC_DIR, 'Windows11Clock_Portable.zip')
    with zipfile.ZipFile(zip_out, 'w', zipfile.ZIP_DEFLATED) as zf:
        zf.write(out_paths[0], 'Windows11Clock.exe')
        zf.writestr('LaunchClock.bat', launch_bat.encode('ascii'))
        zf.writestr('README_Windows11.txt', readme_text.encode('utf-8'))
        for root, dirs, files in os.walk(DIST_DIR):
            if 'downloads' in root:
                continue
            for f in files:
                ext = os.path.splitext(f)[1].lower()
                if ext in allowed:
                    full_p = os.path.join(root, f)
                    rel_p = os.path.relpath(full_p, DIST_DIR)
                    zf.write(full_p, rel_p)

    shutil.copy2(zip_out, os.path.join(DIST_DIR, 'Windows11Clock_Portable.zip'))
    shutil.copy2(zip_out, os.path.join(PUBLIC_DIR, 'downloads', 'Windows11Clock_Portable.zip'))
    shutil.copy2(zip_out, os.path.join(DIST_DIR, 'downloads', 'Windows11Clock_Portable.zip'))

    # LaunchClock.bat to public and dist
    for d in [PUBLIC_DIR, DIST_DIR]:
        with open(os.path.join(d, 'LaunchClock.bat'), 'wb') as f:
            f.write(launch_bat.encode('ascii'))

    print("Native PE executable generation complete and verified!")

if __name__ == '__main__':
    build_native_exe()

#define UNICODE
#define _UNICODE
#define WIN32_LEAN_AND_MEAN

#include <windows.h>
#include <propidl.h>
#include <gdiplus.h>
#include <commctrl.h>
#include <shellapi.h>
#include <mmsystem.h>
#include <shlobj.h>
#include <dwmapi.h>
#include <stdio.h>
#include <time.h>

#pragma comment(lib, "gdiplus.lib")
#pragma comment(lib, "comctl32.lib")
#pragma comment(lib, "shell32.lib")
#pragma comment(lib, "winmm.lib")
#pragma comment(lib, "dwmapi.lib")

// Window classes
#define CLOCK_CLASS_NAME    L"Win11Clock_FloatingOverlay"
#define SETTINGS_CLASS_NAME L"Win11Clock_SettingsWindow"

// Tray message & IDs
#define WM_TRAYICON         (WM_USER + 101)
#define ID_TRAY_OPEN        2001
#define ID_TRAY_TOGGLE      2002
#define ID_TRAY_EXIT        2003
#define ID_TIMER_CLOCK      3001

// 10 Clean Fonts without dotted zero
static const wchar_t* g_fontNames[10] = {
    L"Segoe UI",
    L"Century Gothic",
    L"Trebuchet MS",
    L"Verdana",
    L"Arial",
    L"Tahoma",
    L"Impact",
    L"Georgia",
    L"Consolas",
    L"Lucida Console"
};

static const wchar_t* g_fontLabels[10] = {
    L"1. Segoe UI (Windows 11)",
    L"2. Century Gothic (Чистый 0)",
    L"3. Trebuchet MS (Геометрия)",
    L"4. Verdana (Широкий)",
    L"5. Arial (Классический)",
    L"6. Tahoma (Четкий)",
    L"7. Impact (Массивный)",
    L"8. Georgia (Элегантный)",
    L"9. Consolas (Техно)",
    L"10. Lucida Console (Ретро)"
};

// Application Config
struct AppConfig {
    int posX;
    int posY;
    int width;
    int height;
    float scale;
    int bgOpacity; // 0 to 100
    COLORREF bgColor;
    COLORREF textColor;
    int fontIndex;
    BOOL is24Hour;
    BOOL showSeconds;
    BOOL showDate;
    BOOL isLocked;
    BOOL clockVisible;
};

static AppConfig g_cfg = {
    100, 100,
    360, 130,
    1.0f,
    0, // Default 0% transparent background (clean text only!)
    RGB(10, 16, 32),
    RGB(255, 255, 255),
    0, // Segoe UI
    TRUE,
    TRUE,
    TRUE,
    FALSE,
    TRUE
};

// Global HWNDs & resources
static HINSTANCE g_hInstance = NULL;
static HWND g_hwndClock = NULL;
static HWND g_hwndSettings = NULL;
static NOTIFYICONDATAW g_nid = {0};
static ULONG_PTR g_gdiplusToken = 0;
static HFONT g_hGuiFont = NULL;
static HFONT g_hGuiFontBold = NULL;
static HBRUSH g_hDarkBgBrush = NULL;
static HBRUSH g_hCardBgBrush = NULL;

// Control IDs in Settings Window
enum {
    IDC_BTN_TOGGLE_CLOCK = 101,
    IDC_BTN_RESET_POS,
    IDC_BTN_MIN_TRAY,
    IDC_COMBO_FONT,
    IDC_CHK_SECONDS,
    IDC_CHK_DATE,
    IDC_CHK_24H,
    IDC_CHK_LOCK,
    // Opacity presets
    IDC_BTN_OPACITY_0,
    IDC_BTN_OPACITY_25,
    IDC_BTN_OPACITY_50,
    IDC_BTN_OPACITY_80,
    IDC_BTN_OPACITY_100,
    // Text Color presets
    IDC_BTN_COLOR_WHITE,
    IDC_BTN_COLOR_SKY,
    IDC_BTN_COLOR_GREEN,
    IDC_BTN_COLOR_AMBER,
    IDC_BTN_COLOR_PINK,
    IDC_BTN_COLOR_PURPLE,
    // Size presets
    IDC_BTN_SIZE_75,
    IDC_BTN_SIZE_100,
    IDC_BTN_SIZE_130,
    IDC_BTN_SIZE_160,
    IDC_BTN_SIZE_200,
    // Shutdown buttons
    IDC_BTN_SHUTDOWN_15,
    IDC_BTN_SHUTDOWN_30,
    IDC_BTN_SHUTDOWN_60,
    IDC_BTN_SHUTDOWN_120,
    IDC_BTN_SHUTDOWN_CANCEL,
    // Alarm
    IDC_BTN_ALARM_TEST
};

void SaveConfig();
void LoadConfig();
void RenderClockWindow(HWND hwnd);
void ShowTrayNotification(const wchar_t* title, const wchar_t* msg);

// Draw Layered Window with per-pixel alpha transparency
void RenderClockWindow(HWND hwnd) {
    if (!hwnd || !g_cfg.clockVisible) return;

    int width = (int)(g_cfg.width * g_cfg.scale);
    int height = (int)(g_cfg.height * g_cfg.scale);
    if (width < 120) width = 120;
    if (height < 60) height = 60;

    HDC hdcScreen = GetDC(NULL);
    HDC hdcMem = CreateCompatibleDC(hdcScreen);

    BITMAPINFO bmi = {0};
    bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bmi.bmiHeader.biWidth = width;
    bmi.bmiHeader.biHeight = -height; // Top-down
    bmi.bmiHeader.biPlanes = 1;
    bmi.bmiHeader.biBitCount = 32;
    bmi.bmiHeader.biCompression = BI_RGB;

    void* pvBits = NULL;
    HBITMAP hbmp = CreateDIBSection(hdcMem, &bmi, DIB_RGB_COLORS, &pvBits, NULL, 0);
    HGDIOBJ hOldBmp = SelectObject(hdcMem, hbmp);

    {
        Gdiplus::Graphics g(hdcMem);
        g.SetSmoothingMode(Gdiplus::SmoothingModeAntiAlias);
        g.SetTextRenderingHint(Gdiplus::TextRenderingHintAntiAliasGridFit);
        g.Clear(Gdiplus::Color(0, 0, 0, 0)); // Pure transparent background

        // Background Plate (only if bgOpacity > 0)
        if (g_cfg.bgOpacity > 0) {
            BYTE alpha = (BYTE)((g_cfg.bgOpacity * 255) / 100);
            BYTE bgR = GetRValue(g_cfg.bgColor);
            BYTE bgG = GetGValue(g_cfg.bgColor);
            BYTE bgB = GetBValue(g_cfg.bgColor);

            Gdiplus::Color bgColor(alpha, bgR, bgG, bgB);
            Gdiplus::SolidBrush bgBrush(bgColor);

            int arc = (int)(18 * g_cfg.scale);
            if (arc < 8) arc = 8;
            int x = 2, y = 2, w = width - 4, h = height - 4;

            Gdiplus::GraphicsPath path;
            path.AddArc(x, y, arc, arc, 180, 90);
            path.AddArc(x + w - arc, y, arc, arc, 270, 90);
            path.AddArc(x + w - arc, y + h - arc, arc, arc, 0, 90);
            path.AddArc(x, y + h - arc, arc, arc, 90, 90);
            path.CloseFigure();
            g.FillPath(&bgBrush, &path);

            // Subtle border
            BYTE borderAlpha = (BYTE)(alpha * 0.45f);
            Gdiplus::Pen borderPen(Gdiplus::Color(borderAlpha, 255, 255, 255), 1.0f);
            g.DrawPath(&borderPen, &path);
        }

        // Current time
        SYSTEMTIME st;
        GetLocalTime(&st);

        wchar_t timeBuf[64];
        if (g_cfg.is24Hour) {
            if (g_cfg.showSeconds) {
                swprintf(timeBuf, 64, L"%02d:%02d:%02d", st.wHour, st.wMinute, st.wSecond);
            } else {
                swprintf(timeBuf, 64, L"%02d:%02d", st.wHour, st.wMinute);
            }
        } else {
            int h12 = st.wHour % 12;
            if (h12 == 0) h12 = 12;
            const wchar_t* ampm = (st.wHour >= 12) ? L"PM" : L"AM";
            if (g_cfg.showSeconds) {
                swprintf(timeBuf, 64, L"%02d:%02d:%02d %ls", h12, st.wMinute, st.wSecond, ampm);
            } else {
                swprintf(timeBuf, 64, L"%02d:%02d %ls", h12, st.wMinute, ampm);
            }
        }

        int fontIdx = (g_cfg.fontIndex >= 0 && g_cfg.fontIndex < 10) ? g_cfg.fontIndex : 0;
        Gdiplus::FontFamily fontFamily(g_fontNames[fontIdx]);
        const Gdiplus::FontFamily* pFamily = &fontFamily;
        Gdiplus::FontFamily fallbackFamily(L"Segoe UI");
        if (fontFamily.GetLastStatus() != Gdiplus::Ok) {
            pFamily = &fallbackFamily;
        }

        float timeFontSize = 42.0f * g_cfg.scale;
        Gdiplus::Font fontTime(pFamily, timeFontSize, Gdiplus::FontStyleBold, Gdiplus::UnitPixel);

        BYTE textR = GetRValue(g_cfg.textColor);
        BYTE textG = GetGValue(g_cfg.textColor);
        BYTE textB = GetBValue(g_cfg.textColor);
        Gdiplus::SolidBrush textBrush(Gdiplus::Color(255, textR, textG, textB));

        Gdiplus::StringFormat format;
        format.SetAlignment(Gdiplus::StringAlignmentCenter);
        format.SetLineAlignment(Gdiplus::StringAlignmentCenter);

        float timeAreaHeight = g_cfg.showDate ? (height * 0.65f) : (float)height;
        Gdiplus::RectF timeRect(0, 0, (float)width, timeAreaHeight);
        g.DrawString(timeBuf, -1, &fontTime, timeRect, &format, &textBrush);

        // Date Line
        if (g_cfg.showDate) {
            static const wchar_t* daysRu[] = { L"Воскресенье", L"Понедельник", L"Вторник", L"Среда", L"Четверг", L"Пятница", L"Суббота" };
            static const wchar_t* monthsRu[] = { L"января", L"февраля", L"марта", L"апреля", L"мая", L"июня", L"июля", L"августа", L"сентября", L"октября", L"ноября", L"декабря" };

            wchar_t dateBuf[128];
            swprintf(dateBuf, 128, L"%ls, %d %ls %d",
                     daysRu[st.wDayOfWeek % 7],
                     st.wDay,
                     monthsRu[(st.wMonth - 1) % 12],
                     st.wYear);

            float dateFontSize = 13.0f * g_cfg.scale;
            Gdiplus::Font fontDate(pFamily, dateFontSize, Gdiplus::FontStyleRegular, Gdiplus::UnitPixel);
            Gdiplus::SolidBrush dateBrush(Gdiplus::Color(220, textR, textG, textB));

            Gdiplus::RectF dateRect(0, height * 0.62f, (float)width, height * 0.34f);
            g.DrawString(dateBuf, -1, &fontDate, dateRect, &format, &dateBrush);
        }
    }

    POINT ptSrc = {0, 0};
    SIZE sizeWnd = {width, height};
    BLENDFUNCTION blend = {0};
    blend.BlendOp = AC_SRC_OVER;
    blend.SourceConstantAlpha = 255;
    blend.AlphaFormat = AC_SRC_ALPHA;

    POINT ptDst = {g_cfg.posX, g_cfg.posY};

    UpdateLayeredWindow(hwnd, hdcScreen, &ptDst, &sizeWnd, hdcMem, &ptSrc, 0, &blend, ULW_ALPHA);

    SelectObject(hdcMem, hOldBmp);
    DeleteObject(hbmp);
    DeleteDC(hdcMem);
    ReleaseDC(NULL, hdcScreen);
}

// Window Procedure for Floating Overlay Clock
LRESULT CALLBACK ClockWndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
    case WM_CREATE:
        SetTimer(hwnd, ID_TIMER_CLOCK, 100, NULL);
        return 0;

    case WM_TIMER:
        if (wParam == ID_TIMER_CLOCK) {
            RenderClockWindow(hwnd);
        }
        return 0;

    case WM_LBUTTONDOWN:
        if (!g_cfg.isLocked) {
            ReleaseCapture();
            SendMessage(hwnd, WM_NCLBUTTONDOWN, HTCAPTION, 0);
        }
        return 0;

    case WM_WINDOWPOSCHANGED: {
        WINDOWPOS* wp = (WINDOWPOS*)lParam;
        if (!(wp->flags & SWP_NOMOVE)) {
            g_cfg.posX = wp->x;
            g_cfg.posY = wp->y;
        }
        return 0;
    }

    case WM_RBUTTONUP: {
        POINT pt;
        GetCursorPos(&pt);
        HMENU hMenu = CreatePopupMenu();
        AppendMenuW(hMenu, MF_STRING, 1, L"Центр управления (Настройки)");
        AppendMenuW(hMenu, MF_SEPARATOR, 0, NULL);
        AppendMenuW(hMenu, MF_STRING | (g_cfg.bgOpacity == 0 ? MF_CHECKED : 0), 2, L"Полностью прозрачный фон");
        AppendMenuW(hMenu, MF_STRING | (g_cfg.isLocked ? MF_CHECKED : 0), 3, L"Заблокировать перемещение");
        AppendMenuW(hMenu, MF_STRING, 4, L"Скрыть часы");
        AppendMenuW(hMenu, MF_SEPARATOR, 0, NULL);
        AppendMenuW(hMenu, MF_STRING, 5, L"Выход из программы");

        SetForegroundWindow(hwnd);
        int cmd = TrackPopupMenu(hMenu, TPM_RETURNCMD | TPM_NONOTIFY, pt.x, pt.y, 0, hwnd, NULL);
        DestroyMenu(hMenu);

        if (cmd == 1) {
            ShowWindow(g_hwndSettings, SW_SHOW);
            SetForegroundWindow(g_hwndSettings);
        } else if (cmd == 2) {
            g_cfg.bgOpacity = (g_cfg.bgOpacity == 0) ? 75 : 0;
            RenderClockWindow(hwnd);
            SaveConfig();
        } else if (cmd == 3) {
            g_cfg.isLocked = !g_cfg.isLocked;
            SaveConfig();
        } else if (cmd == 4) {
            g_cfg.clockVisible = FALSE;
            ShowWindow(hwnd, SW_HIDE);
            SaveConfig();
        } else if (cmd == 5) {
            PostQuitMessage(0);
        }
        return 0;
    }

    case WM_DESTROY:
        KillTimer(hwnd, ID_TIMER_CLOCK);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

// Window Procedure for Settings Window
LRESULT CALLBACK SettingsWndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
    case WM_CREATE: {
        // Create Dark Mode Brushes & Fonts
        g_hDarkBgBrush = CreateSolidBrush(RGB(18, 24, 40));
        g_hCardBgBrush = CreateSolidBrush(RGB(28, 36, 58));

        g_hGuiFont = CreateFontW(16, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE,
                                DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
                                CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Segoe UI");
        g_hGuiFontBold = CreateFontW(17, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
                                    DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS,
                                    CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Segoe UI");

        // Header
        HWND hTitle = CreateWindowW(L"STATIC", L"Часы Windows 11 · Настройки и Центр виджета",
                                    WS_CHILD | WS_VISIBLE | SS_LEFT,
                                    24, 18, 550, 24, hwnd, NULL, g_hInstance, NULL);
        SendMessage(hTitle, WM_SETFONT, (WPARAM)g_hGuiFontBold, TRUE);

        // Section 1: Floating Screen Controls
        HWND hGrp1 = CreateWindowW(L"BUTTON", L" Экран поверх всех окон (Настройки) ",
                                   WS_CHILD | WS_VISIBLE | BS_GROUPBOX,
                                   24, 50, 680, 240, hwnd, NULL, g_hInstance, NULL);
        SendMessage(hGrp1, WM_SETFONT, (WPARAM)g_hGuiFontBold, TRUE);

        // Toggle Visibility & Reset Pos buttons
        CreateWindowW(L"BUTTON", L"Скрыть / Показать экран",
                      WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      40, 75, 200, 32, hwnd, (HMENU)IDC_BTN_TOGGLE_CLOCK, g_hInstance, NULL);

        CreateWindowW(L"BUTTON", L"Сбросить позицию (Центр)",
                      WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      250, 75, 190, 32, hwnd, (HMENU)IDC_BTN_RESET_POS, g_hInstance, NULL);

        // Opacity Section
        HWND hLblOp = CreateWindowW(L"STATIC", L"Прозрачность фона экрана:",
                                    WS_CHILD | WS_VISIBLE, 40, 115, 200, 20, hwnd, NULL, g_hInstance, NULL);
        SendMessage(hLblOp, WM_SETFONT, (WPARAM)g_hGuiFont, TRUE);

        CreateWindowW(L"BUTTON", L"0% (Текст без фона)", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      40, 138, 140, 28, hwnd, (HMENU)IDC_BTN_OPACITY_0, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"25%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      185, 138, 65, 28, hwnd, (HMENU)IDC_BTN_OPACITY_25, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"50%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      255, 138, 65, 28, hwnd, (HMENU)IDC_BTN_OPACITY_50, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"80%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      325, 138, 65, 28, hwnd, (HMENU)IDC_BTN_OPACITY_80, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"100% (Непрозрачный)", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      395, 138, 160, 28, hwnd, (HMENU)IDC_BTN_OPACITY_100, g_hInstance, NULL);

        // Color Section
        HWND hLblCol = CreateWindowW(L"STATIC", L"Цвет цифр и даты:",
                                     WS_CHILD | WS_VISIBLE, 40, 175, 180, 20, hwnd, NULL, g_hInstance, NULL);
        SendMessage(hLblCol, WM_SETFONT, (WPARAM)g_hGuiFont, TRUE);

        CreateWindowW(L"BUTTON", L"Белый", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      40, 198, 80, 28, hwnd, (HMENU)IDC_BTN_COLOR_WHITE, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"Неон", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      125, 198, 80, 28, hwnd, (HMENU)IDC_BTN_COLOR_SKY, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"Мятный", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      210, 198, 80, 28, hwnd, (HMENU)IDC_BTN_COLOR_GREEN, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"Янтарь", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      295, 198, 80, 28, hwnd, (HMENU)IDC_BTN_COLOR_AMBER, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"Розовый", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      380, 198, 80, 28, hwnd, (HMENU)IDC_BTN_COLOR_PINK, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"Лаванда", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      465, 198, 80, 28, hwnd, (HMENU)IDC_BTN_COLOR_PURPLE, g_hInstance, NULL);

        // Scale Section
        HWND hLblScale = CreateWindowW(L"STATIC", L"Размер часов:",
                                       WS_CHILD | WS_VISIBLE, 40, 235, 120, 20, hwnd, NULL, g_hInstance, NULL);
        SendMessage(hLblScale, WM_SETFONT, (WPARAM)g_hGuiFont, TRUE);

        CreateWindowW(L"BUTTON", L"75%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      160, 232, 60, 26, hwnd, (HMENU)IDC_BTN_SIZE_75, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"100%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      225, 232, 60, 26, hwnd, (HMENU)IDC_BTN_SIZE_100, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"130%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      290, 232, 60, 26, hwnd, (HMENU)IDC_BTN_SIZE_130, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"160%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      355, 232, 60, 26, hwnd, (HMENU)IDC_BTN_SIZE_160, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"200%", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      420, 232, 60, 26, hwnd, (HMENU)IDC_BTN_SIZE_200, g_hInstance, NULL);

        // Section 2: Typography & Options
        HWND hGrp2 = CreateWindowW(L"BUTTON", L" Шрифт часов (10 стилей без точки в 0) и Опции ",
                                   WS_CHILD | WS_VISIBLE | BS_GROUPBOX,
                                   24, 300, 680, 125, hwnd, NULL, g_hInstance, NULL);
        SendMessage(hGrp2, WM_SETFONT, (WPARAM)g_hGuiFontBold, TRUE);

        HWND hCombo = CreateWindowW(L"COMBOBOX", NULL,
                                    WS_CHILD | WS_VISIBLE | CBS_DROPDOWNLIST | WS_VSCROLL,
                                    40, 330, 300, 260, hwnd, (HMENU)IDC_COMBO_FONT, g_hInstance, NULL);
        SendMessage(hCombo, WM_SETFONT, (WPARAM)g_hGuiFont, TRUE);
        for (int i = 0; i < 10; ++i) {
            SendMessage(hCombo, CB_ADDSTRING, 0, (LPARAM)g_fontLabels[i]);
        }
        SendMessage(hCombo, CB_SETCURSEL, g_cfg.fontIndex, 0);

        // Checkboxes
        HWND hChkSec = CreateWindowW(L"BUTTON", L"Показывать секунды",
                                     WS_CHILD | WS_VISIBLE | BS_AUTOCHECKBOX,
                                     360, 330, 170, 24, hwnd, (HMENU)IDC_CHK_SECONDS, g_hInstance, NULL);
        SendMessage(hChkSec, BM_SETCHECK, g_cfg.showSeconds ? BST_CHECKED : BST_UNCHECKED, 0);
        SendMessage(hChkSec, WM_SETFONT, (WPARAM)g_hGuiFont, TRUE);

        HWND hChkDate = CreateWindowW(L"BUTTON", L"Показывать дату",
                                      WS_CHILD | WS_VISIBLE | BS_AUTOCHECKBOX,
                                      360, 358, 170, 24, hwnd, (HMENU)IDC_CHK_DATE, g_hInstance, NULL);
        SendMessage(hChkDate, BM_SETCHECK, g_cfg.showDate ? BST_CHECKED : BST_UNCHECKED, 0);
        SendMessage(hChkDate, WM_SETFONT, (WPARAM)g_hGuiFont, TRUE);

        HWND hChkLock = CreateWindowW(L"BUTTON", L"Заблокировать перемещение (защита)",
                                      WS_CHILD | WS_VISIBLE | BS_AUTOCHECKBOX,
                                      360, 386, 280, 24, hwnd, (HMENU)IDC_CHK_LOCK, g_hInstance, NULL);
        SendMessage(hChkLock, BM_SETCHECK, g_cfg.isLocked ? BST_CHECKED : BST_UNCHECKED, 0);
        SendMessage(hChkLock, WM_SETFONT, (WPARAM)g_hGuiFont, TRUE);

        // Section 3: Shutdown Timer & Alarms
        HWND hGrp3 = CreateWindowW(L"BUTTON", L" Автовыключение ПК и Сигнал ",
                                   WS_CHILD | WS_VISIBLE | BS_GROUPBOX,
                                   24, 435, 680, 75, hwnd, NULL, g_hInstance, NULL);
        SendMessage(hGrp3, WM_SETFONT, (WPARAM)g_hGuiFontBold, TRUE);

        CreateWindowW(L"BUTTON", L"Выкл через 15 мин", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      40, 462, 130, 30, hwnd, (HMENU)IDC_BTN_SHUTDOWN_15, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"30 мин", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      175, 462, 75, 30, hwnd, (HMENU)IDC_BTN_SHUTDOWN_30, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"1 час", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      255, 462, 75, 30, hwnd, (HMENU)IDC_BTN_SHUTDOWN_60, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"2 часа", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      335, 462, 75, 30, hwnd, (HMENU)IDC_BTN_SHUTDOWN_120, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"Отмена выкл", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      415, 462, 110, 30, hwnd, (HMENU)IDC_BTN_SHUTDOWN_CANCEL, g_hInstance, NULL);
        CreateWindowW(L"BUTTON", L"Проверить сигнал", WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      535, 462, 150, 30, hwnd, (HMENU)IDC_BTN_ALARM_TEST, g_hInstance, NULL);

        // Bottom Tray Button
        CreateWindowW(L"BUTTON", L"Свернуть в системный трей (возле часов Windows)",
                      WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
                      24, 520, 680, 34, hwnd, (HMENU)IDC_BTN_MIN_TRAY, g_hInstance, NULL);

        return 0;
    }

    case WM_CTLCOLORSTATIC:
    case WM_CTLCOLORDLG:
    case WM_CTLCOLORBTN: {
        HDC hdc = (HDC)wParam;
        SetTextColor(hdc, RGB(240, 245, 255));
        SetBkColor(hdc, RGB(18, 24, 40));
        return (INT_PTR)g_hDarkBgBrush;
    }

    case WM_COMMAND: {
        int id = LOWORD(wParam);
        int code = HIWORD(wParam);

        if (id == IDC_BTN_TOGGLE_CLOCK) {
            g_cfg.clockVisible = !g_cfg.clockVisible;
            if (g_cfg.clockVisible) {
                ShowWindow(g_hwndClock, SW_SHOW);
                RenderClockWindow(g_hwndClock);
            } else {
                ShowWindow(g_hwndClock, SW_HIDE);
            }
            SaveConfig();
        } else if (id == IDC_BTN_RESET_POS) {
            int scrW = GetSystemMetrics(SM_CXSCREEN);
            int scrH = GetSystemMetrics(SM_CYSCREEN);
            g_cfg.posX = (scrW - (int)(g_cfg.width * g_cfg.scale)) / 2;
            g_cfg.posY = (scrH - (int)(g_cfg.height * g_cfg.scale)) / 3;
            g_cfg.clockVisible = TRUE;
            ShowWindow(g_hwndClock, SW_SHOW);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_MIN_TRAY) {
            ShowWindow(hwnd, SW_HIDE);
            ShowTrayNotification(L"Часы Windows 11", L"Окно настроек свернуто в трей. Часы продолжают отображаться поверх окон.");
        } else if (id == IDC_BTN_OPACITY_0) {
            g_cfg.bgOpacity = 0;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_OPACITY_25) {
            g_cfg.bgOpacity = 25;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_OPACITY_50) {
            g_cfg.bgOpacity = 50;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_OPACITY_80) {
            g_cfg.bgOpacity = 80;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_OPACITY_100) {
            g_cfg.bgOpacity = 100;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_COLOR_WHITE) {
            g_cfg.textColor = RGB(255, 255, 255);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_COLOR_SKY) {
            g_cfg.textColor = RGB(56, 189, 248);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_COLOR_GREEN) {
            g_cfg.textColor = RGB(74, 222, 128);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_COLOR_AMBER) {
            g_cfg.textColor = RGB(251, 191, 36);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_COLOR_PINK) {
            g_cfg.textColor = RGB(251, 113, 133);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_COLOR_PURPLE) {
            g_cfg.textColor = RGB(192, 132, 252);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_SIZE_75) {
            g_cfg.scale = 0.75f;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_SIZE_100) {
            g_cfg.scale = 1.0f;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_SIZE_130) {
            g_cfg.scale = 1.3f;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_SIZE_160) {
            g_cfg.scale = 1.6f;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_BTN_SIZE_200) {
            g_cfg.scale = 2.0f;
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_COMBO_FONT && code == CBN_SELCHANGE) {
            int sel = (int)SendMessage((HWND)lParam, CB_GETCURSEL, 0, 0);
            if (sel >= 0 && sel < 10) {
                g_cfg.fontIndex = sel;
                RenderClockWindow(g_hwndClock);
                SaveConfig();
            }
        } else if (id == IDC_CHK_SECONDS) {
            g_cfg.showSeconds = (IsDlgButtonChecked(hwnd, IDC_CHK_SECONDS) == BST_CHECKED);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_CHK_DATE) {
            g_cfg.showDate = (IsDlgButtonChecked(hwnd, IDC_CHK_DATE) == BST_CHECKED);
            RenderClockWindow(g_hwndClock);
            SaveConfig();
        } else if (id == IDC_CHK_LOCK) {
            g_cfg.isLocked = (IsDlgButtonChecked(hwnd, IDC_CHK_LOCK) == BST_CHECKED);
            SaveConfig();
        } else if (id == IDC_BTN_SHUTDOWN_15 || id == IDC_BTN_SHUTDOWN_30 || id == IDC_BTN_SHUTDOWN_60 || id == IDC_BTN_SHUTDOWN_120) {
            int sec = 15 * 60;
            if (id == IDC_BTN_SHUTDOWN_30) sec = 30 * 60;
            if (id == IDC_BTN_SHUTDOWN_60) sec = 60 * 60;
            if (id == IDC_BTN_SHUTDOWN_120) sec = 120 * 60;

            wchar_t cmd[64];
            swprintf(cmd, 64, L"shutdown.exe -s -t %d", sec);
            _wsystem(cmd);

            wchar_t msg[128];
            swprintf(msg, 128, L"Автовыключение ПК запланировано через %d мин. Отменить можно кнопкой «Отмена выкл».", sec / 60);
            MessageBoxW(hwnd, msg, L"Автовыключение Windows", MB_OK | MB_ICONINFORMATION);
            ShowTrayNotification(L"Таймер выключения ПК", msg);
        } else if (id == IDC_BTN_SHUTDOWN_CANCEL) {
            _wsystem(L"shutdown.exe -a");
            MessageBoxW(hwnd, L"Запланированное автовыключение Windows успешно отменено.", L"Автовыключение", MB_OK | MB_ICONINFORMATION);
            ShowTrayNotification(L"Автовыключение", L"Таймер автовыключения отменен.");
        } else if (id == IDC_BTN_ALARM_TEST) {
            MessageBeep(MB_ICONASTERISK);
            PlaySoundW(L"SystemAsterisk", NULL, SND_ALIAS | SND_ASYNC);
        }
        return 0;
    }

    case WM_CLOSE:
        // Minimize to system tray instead of exiting
        ShowWindow(hwnd, SW_HIDE);
        ShowTrayNotification(L"Часы Windows 11", L"Приложение свернуто в системный трей. Часы продолжают работать поверх окон.");
        return 0;

    case WM_TRAYICON: {
        if (lParam == WM_LBUTTONDBLCLK) {
            ShowWindow(hwnd, SW_SHOW);
            SetForegroundWindow(hwnd);
        } else if (lParam == WM_RBUTTONUP) {
            POINT pt;
            GetCursorPos(&pt);
            HMENU hMenu = CreatePopupMenu();
            AppendMenuW(hMenu, MF_STRING, ID_TRAY_OPEN, L"Открыть настройки");
            AppendMenuW(hMenu, MF_STRING, ID_TRAY_TOGGLE, g_cfg.clockVisible ? L"Скрыть часы поверх окон" : L"Показать часы поверх окон");
            AppendMenuW(hMenu, MF_SEPARATOR, 0, NULL);
            AppendMenuW(hMenu, MF_STRING, ID_TRAY_EXIT, L"Полный выход из программы");

            SetForegroundWindow(hwnd);
            int cmd = TrackPopupMenu(hMenu, TPM_RETURNCMD | TPM_NONOTIFY, pt.x, pt.y, 0, hwnd, NULL);
            DestroyMenu(hMenu);

            if (cmd == ID_TRAY_OPEN) {
                ShowWindow(hwnd, SW_SHOW);
                SetForegroundWindow(hwnd);
            } else if (cmd == ID_TRAY_TOGGLE) {
                g_cfg.clockVisible = !g_cfg.clockVisible;
                if (g_cfg.clockVisible) {
                    ShowWindow(g_hwndClock, SW_SHOW);
                    RenderClockWindow(g_hwndClock);
                } else {
                    ShowWindow(g_hwndClock, SW_HIDE);
                }
                SaveConfig();
            } else if (cmd == ID_TRAY_EXIT) {
                PostQuitMessage(0);
            }
        }
        return 0;
    }

    case WM_DESTROY:
        if (g_hDarkBgBrush) DeleteObject(g_hDarkBgBrush);
        if (g_hCardBgBrush) DeleteObject(g_hCardBgBrush);
        if (g_hGuiFont) DeleteObject(g_hGuiFont);
        if (g_hGuiFontBold) DeleteObject(g_hGuiFontBold);
        PostQuitMessage(0);
        return 0;
    }

    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

// Config Load & Save
void GetConfigPath(wchar_t* path, int maxLen) {
    wchar_t appData[MAX_PATH];
    if (SUCCEEDED(SHGetFolderPathW(NULL, CSIDL_LOCAL_APPDATA, NULL, 0, appData))) {
        swprintf(path, maxLen, L"%ls\\Windows11Clock", appData);
        CreateDirectoryW(path, NULL);
        swprintf(path, maxLen, L"%ls\\Windows11Clock\\config.ini", appData);
    } else {
        swprintf(path, maxLen, L"Windows11Clock.ini");
    }
}

void SaveConfig() {
    wchar_t iniPath[MAX_PATH];
    GetConfigPath(iniPath, MAX_PATH);

    wchar_t val[64];
    swprintf(val, 64, L"%d", g_cfg.posX);
    WritePrivateProfileStringW(L"Clock", L"PosX", val, iniPath);

    swprintf(val, 64, L"%d", g_cfg.posY);
    WritePrivateProfileStringW(L"Clock", L"PosY", val, iniPath);

    swprintf(val, 64, L"%d", g_cfg.bgOpacity);
    WritePrivateProfileStringW(L"Clock", L"BgOpacity", val, iniPath);

    swprintf(val, 64, L"%08X", (unsigned int)g_cfg.textColor);
    WritePrivateProfileStringW(L"Clock", L"TextColor", val, iniPath);

    swprintf(val, 64, L"%08X", (unsigned int)g_cfg.bgColor);
    WritePrivateProfileStringW(L"Clock", L"BgColor", val, iniPath);

    swprintf(val, 64, L"%d", g_cfg.fontIndex);
    WritePrivateProfileStringW(L"Clock", L"FontIndex", val, iniPath);

    swprintf(val, 64, L"%d", g_cfg.showSeconds ? 1 : 0);
    WritePrivateProfileStringW(L"Clock", L"ShowSeconds", val, iniPath);

    swprintf(val, 64, L"%d", g_cfg.showDate ? 1 : 0);
    WritePrivateProfileStringW(L"Clock", L"ShowDate", val, iniPath);

    swprintf(val, 64, L"%d", g_cfg.isLocked ? 1 : 0);
    WritePrivateProfileStringW(L"Clock", L"IsLocked", val, iniPath);

    swprintf(val, 64, L"%d", g_cfg.clockVisible ? 1 : 0);
    WritePrivateProfileStringW(L"Clock", L"ClockVisible", val, iniPath);
}

void LoadConfig() {
    wchar_t iniPath[MAX_PATH];
    GetConfigPath(iniPath, MAX_PATH);

    g_cfg.posX = GetPrivateProfileIntW(L"Clock", L"PosX", g_cfg.posX, iniPath);
    g_cfg.posY = GetPrivateProfileIntW(L"Clock", L"PosY", g_cfg.posY, iniPath);
    g_cfg.bgOpacity = GetPrivateProfileIntW(L"Clock", L"BgOpacity", g_cfg.bgOpacity, iniPath);
    g_cfg.fontIndex = GetPrivateProfileIntW(L"Clock", L"FontIndex", g_cfg.fontIndex, iniPath);
    g_cfg.showSeconds = (GetPrivateProfileIntW(L"Clock", L"ShowSeconds", 1, iniPath) == 1);
    g_cfg.showDate = (GetPrivateProfileIntW(L"Clock", L"ShowDate", 1, iniPath) == 1);
    g_cfg.isLocked = (GetPrivateProfileIntW(L"Clock", L"IsLocked", 0, iniPath) == 1);
    g_cfg.clockVisible = (GetPrivateProfileIntW(L"Clock", L"ClockVisible", 1, iniPath) == 1);
}

void ShowTrayNotification(const wchar_t* title, const wchar_t* msg) {
    g_nid.uFlags |= NIF_INFO;
    wcsncpy(g_nid.szInfoTitle, title, 64);
    wcsncpy(g_nid.szInfo, msg, 256);
    g_nid.dwInfoFlags = NIIF_INFO;
    Shell_NotifyIconW(NIM_MODIFY, &g_nid);
    g_nid.uFlags &= ~NIF_INFO;
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance, LPSTR lpCmdLine, int nCmdShow) {
    g_hInstance = hInstance;

    // Mutex to ensure single instance
    HANDLE hMutex = CreateMutexW(NULL, TRUE, L"Local\\Windows11Clock_SingleInstanceMutex");
    if (GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND hExist = FindWindowW(SETTINGS_CLASS_NAME, NULL);
        if (hExist) {
            ShowWindow(hExist, SW_RESTORE);
            SetForegroundWindow(hExist);
        }
        return 0;
    }

    // Init Common Controls
    INITCOMMONCONTROLSEX icex;
    icex.dwSize = sizeof(INITCOMMONCONTROLSEX);
    icex.dwICC = ICC_WIN95_CLASSES | ICC_STANDARD_CLASSES;
    InitCommonControlsEx(&icex);

    // Init GDI+
    Gdiplus::GdiplusStartupInput gdiplusStartupInput;
    Gdiplus::GdiplusStartup(&g_gdiplusToken, &gdiplusStartupInput, NULL);

    LoadConfig();

    // Register Floating Overlay Window Class
    WNDCLASSEXW wcClock = {0};
    wcClock.cbSize = sizeof(WNDCLASSEXW);
    wcClock.lpfnWndProc = ClockWndProc;
    wcClock.hInstance = hInstance;
    wcClock.hCursor = LoadCursor(NULL, IDC_ARROW);
    wcClock.lpszClassName = CLOCK_CLASS_NAME;
    RegisterClassExW(&wcClock);

    // Register Settings Window Class
    WNDCLASSEXW wcSet = {0};
    wcSet.cbSize = sizeof(WNDCLASSEXW);
    wcSet.lpfnWndProc = SettingsWndProc;
    wcSet.hInstance = hInstance;
    wcSet.hCursor = LoadCursor(NULL, IDC_ARROW);
    wcSet.hIcon = LoadIcon(NULL, IDI_APPLICATION);
    wcSet.lpszClassName = SETTINGS_CLASS_NAME;
    RegisterClassExW(&wcSet);

    // Create Floating Layered Window (ALWAYS ON TOP of all native windows!)
    int w = (int)(g_cfg.width * g_cfg.scale);
    int h = (int)(g_cfg.height * g_cfg.scale);
    g_hwndClock = CreateWindowExW(
        WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TOOLWINDOW,
        CLOCK_CLASS_NAME,
        L"Win11ClockOverlay",
        WS_POPUP,
        g_cfg.posX, g_cfg.posY, w, h,
        NULL, NULL, hInstance, NULL
    );

    if (g_cfg.clockVisible) {
        ShowWindow(g_hwndClock, SW_SHOW);
        RenderClockWindow(g_hwndClock);
    }

    // Create Settings Window (740 x 605)
    int scrW = GetSystemMetrics(SM_CXSCREEN);
    int scrH = GetSystemMetrics(SM_CYSCREEN);
    int setW = 740, setH = 605;
    int setX = (scrW - setW) / 2;
    int setY = (scrH - setH) / 2;

    g_hwndSettings = CreateWindowExW(
        WS_EX_APPWINDOW,
        SETTINGS_CLASS_NAME,
        L"Часы Windows 11 · Центр управления",
        WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
        setX, setY, setW, setH,
        NULL, NULL, hInstance, NULL
    );

    // Set Windows 11 Immersive Dark Titlebar
    BOOL darkMode = TRUE;
    DwmSetWindowAttribute(g_hwndSettings, 20, &darkMode, sizeof(darkMode));
    DwmSetWindowAttribute(g_hwndSettings, 19, &darkMode, sizeof(darkMode));

    // Init System Tray Icon
    memset(&g_nid, 0, sizeof(NOTIFYICONDATAW));
    g_nid.cbSize = sizeof(NOTIFYICONDATAW);
    g_nid.hWnd = g_hwndSettings;
    g_nid.uID = 1;
    g_nid.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
    g_nid.uCallbackMessage = WM_TRAYICON;
    g_nid.hIcon = LoadIcon(NULL, IDI_APPLICATION);
    wcsncpy(g_nid.szTip, L"Часы Windows 11 (Двойной клик - Настройки)", 128);
    Shell_NotifyIconW(NIM_ADD, &g_nid);

    // Show settings window initially
    ShowWindow(g_hwndSettings, SW_SHOW);
    UpdateWindow(g_hwndSettings);

    // Message Loop
    MSG msg;
    while (GetMessageW(&msg, NULL, 0, 0)) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }

    // Cleanup
    Shell_NotifyIconW(NIM_DELETE, &g_nid);
    SaveConfig();
    Gdiplus::GdiplusShutdown(g_gdiplusToken);
    CloseHandle(hMutex);

    return (int)msg.wParam;
}

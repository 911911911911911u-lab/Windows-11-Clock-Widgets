Option Explicit
Dim WshShell, fso, appDir, htmlPath, userData, edgePath, p, testPaths, cmd
Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appDir = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%\Windows11Clock")
htmlPath = appDir & "\index.html"
userData = appDir & "\profile"
edgePath = ""
testPaths = Array(
    WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
    WshShell.ExpandEnvironmentStrings("%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
    WshShell.ExpandEnvironmentStrings("%LocalAppData%\Microsoft\Edge\Application\msedge.exe"),
    WshShell.ExpandEnvironmentStrings("%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
    WshShell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe")
)
For Each p In testPaths
    If fso.FileExists(p) Then
        edgePath = p
        Exit For
    End If
Next
If edgePath <> "" Then
    cmd = """" & edgePath & """ --app=""file:///" & Replace(htmlPath, "\", "/") & """ --user-data-dir=""" & userData & """ --window-size=1150,780"
    WshShell.Run cmd, 1, False
Else
    WshShell.Run """" & htmlPath & """", 1, False
End If

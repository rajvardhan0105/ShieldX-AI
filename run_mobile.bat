@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"

echo ========================================================
echo   ShieldX AI - Mobile / Same Wi-Fi Launcher (Single Port)
echo ========================================================

if not exist "frontend\dist\index.html" (
    echo Building production frontend for single-port phone access...
    pushd frontend
    if not exist "node_modules" (
        call npm install
        if errorlevel 1 (
            popd
            echo Failed to install frontend dependencies.
            pause
            exit /b 1
        )
    )
    call npm run build
    if errorlevel 1 (
        popd
        echo Frontend build failed.
        pause
        exit /b 1
    )
    popd
)

where ollama >nul 2>nul
if %errorlevel%==0 (
    echo Checking local Ollama AI service...
    powershell -NoProfile -Command "try { Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 1 | Out-Null } catch { Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden }"
)

set "LAN_IP="
for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "$ip = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.InterfaceAlias -notmatch 'Loopback|vEthernet|Virtual|WSL|VMware' } | Sort-Object InterfaceMetric | Select-Object -First 1 -ExpandProperty IPAddress; if ($ip) { $ip }"`) do set "LAN_IP=%%I"

echo.
echo Starting ShieldX AI (UI + API) on http://0.0.0.0:8000 ...
echo.
if defined LAN_IP (
    echo   Open on your Phone ^(same Wi-Fi^):  http://!LAN_IP!:8000
) else (
    echo   Could not auto-detect LAN IP. Run 'ipconfig' and open: http://^<YOUR_PC_IP^>:8000
)
echo   Open on this PC:                  http://127.0.0.1:8000
echo   API Docs:                         http://127.0.0.1:8000/docs
echo   Demo Account:                     analyst@shieldx.ai / ShieldX@2026!
echo.
echo   Tip: Allow Python / port 8000 in Windows Defender Firewall if prompted.
echo   Tip: On your phone, tap the browser menu -^> Add to Home Screen.
echo        ^(Full offline PWA install requires HTTPS via e.g. cloudflared or ngrok.^)
echo ========================================================
echo.

python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
if errorlevel 1 (
    echo.
    echo ShieldX AI exited with an error. Make sure Python dependencies are installed ^(install.bat^).
    pause
)

@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   ShieldX AI - Starting AI & Web Platform
echo ============================================

where ollama >nul 2>nul
if %errorlevel%==0 (
    echo Checking local Ollama AI service...
    powershell -NoProfile -Command "try { Invoke-RestMethod -Uri 'http://127.0.0.1:11434/api/tags' -TimeoutSec 1 | Out-Null } catch { Start-Process ollama -ArgumentList 'serve' -WindowStyle Hidden }"
)

echo Starting FastAPI Backend on http://127.0.0.1:8000 ...
start "ShieldX AI Backend" cmd /k "cd /d ""%~dp0"" && python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000"

echo Starting Frontend UI on http://127.0.0.1:5173 ...
start "ShieldX AI Frontend" cmd /k "cd /d ""%~dp0frontend"" && npm run dev"

echo Waiting for ShieldX AI Backend (:8000) and Frontend (:5173) to become ready...
powershell -NoProfile -Command "for ($i=0; $i -lt 60; $i++) { try { $b = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8000/api/health' -TimeoutSec 1; $f = Test-NetConnection -ComputerName 127.0.0.1 -Port 5173 -InformationLevel Quiet -WarningAction SilentlyContinue; if ($b.StatusCode -eq 200 -and $f) { break } } catch {}; Start-Sleep -Milliseconds 750 }"
start "" "http://127.0.0.1:5173"

echo.
echo ShieldX AI is running!
echo Web UI:   http://127.0.0.1:5173
echo API Docs: http://127.0.0.1:8000/docs
echo Demo Account: analyst@shieldx.ai / ShieldX@2026!

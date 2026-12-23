@echo off
setlocal
cd /d "%~dp0"

if "%~1"=="--cli" (
    call "%~dp0install.bat"
    if errorlevel 1 exit /b %errorlevel%
    call "%~dp0run.bat"
    exit /b %errorlevel%
)

echo Launching ShieldX AI Install & Run Control Center...
python ShieldX_Launcher.py
if errorlevel 1 (
    echo Falling back to CLI Install & Run...
    call "%~dp0install.bat"
    if errorlevel 1 exit /b %errorlevel%
    call "%~dp0run.bat"
)

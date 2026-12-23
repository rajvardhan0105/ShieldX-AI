@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   ShieldX AI - One-Click Installer
echo ============================================

if not exist ".env" (
    echo [1/4] Creating .env from template...
    python -c "import secrets, pathlib; t=pathlib.Path('.env.example').read_text(encoding='utf-8').replace('change-this-to-a-64-char-cryptographically-random-secret-key', secrets.token_hex(32)); pathlib.Path('.env').write_text(t, encoding='utf-8')"
) else (
    echo [1/4] .env already configured.
)

echo [2/4] Installing Python dependencies...
python -m pip install -r requirements.txt
if errorlevel 1 (
    echo Failed to install Python dependencies.
    pause
    exit /b 1
)

if not exist "trained_models\phishing_message_model.joblib" (
    echo [3/4] Training ML phishing & URL models...
    python -m backend.ml_engine.train_pipeline
) else (
    echo [3/4] Trained ML models already present.
)

echo [4/4] Installing and building Frontend UI...
pushd frontend
if not exist "node_modules" (
    call npm install
    if errorlevel 1 (
        popd
        echo Failed to install npm packages.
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

echo.
echo ShieldX AI installation complete! Run run.bat or Install_and_Run.bat to launch.

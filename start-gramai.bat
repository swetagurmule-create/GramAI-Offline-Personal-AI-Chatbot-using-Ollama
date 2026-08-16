@echo off
title GramAI - local offline AI
setlocal

echo ============================================
echo   GramAI - starting local offline app
echo ============================================

echo.
echo Checking Ollama on http://127.0.0.1:11434 ...
curl --silent --fail http://127.0.0.1:11434 >nul 2>nul
if errorlevel 1 (
  where ollama >nul 2>nul
  if errorlevel 1 (
    echo [ERROR] Ollama was not found in PATH.
    echo Install Ollama, then run: ollama pull llama3.2:3b
    pause
    exit /b 1
  )
  echo [INFO] Ollama is not responding. Starting Ollama...
  start "Ollama" /min cmd /c "ollama serve"
  echo Waiting for Ollama...
  for /L %%I in (1,1,15) do (
    timeout /t 1 /nobreak >nul
    curl --silent --fail http://127.0.0.1:11434 >nul 2>nul
    if not errorlevel 1 goto ollama_ok
  )
  echo [ERROR] Ollama did not become available on port 11434.
  echo Start Ollama manually and try again.
  pause
  exit /b 1
) else (
  echo [OK] Ollama is already running. No second Ollama process will be started.
)

:ollama_ok
echo [OK] Ollama is ready.
echo.
echo Starting GramAI backend on http://127.0.0.1:8000 ...
start "GramAI backend" cmd /k "cd /d %~dp0backend && (if not exist .venv python -m venv .venv) && .venv\Scripts\python -m pip install -q -r requirements.txt && .venv\Scripts\python -m uvicorn main:app --host 127.0.0.1 --port 8000"

echo Starting GramAI frontend ...
start "GramAI frontend" cmd /k "cd /d %~dp0 && (if not exist node_modules npm install) && npm run dev"

echo.
echo Wait for both windows to finish starting.
echo Open the http://localhost:... URL printed by the frontend terminal.
echo In GramAI Settings use: http://127.0.0.1:8000
pause

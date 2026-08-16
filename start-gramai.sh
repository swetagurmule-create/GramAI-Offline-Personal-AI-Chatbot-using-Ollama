#!/usr/bin/env bash
# macOS / Linux equivalent of start-gramai.bat
set -e
cd "$(dirname "$0")"
( cd backend && python3 -m venv .venv 2>/dev/null || true
  ./.venv/bin/python -m pip install -q -r requirements.txt
  ./.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 8000 ) &
[ -d node_modules ] || npm install
npm run dev

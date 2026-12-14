@echo off
REM Attendify - one-click start on Windows (needs Node.js installed: https://nodejs.org)
REM Before first run: copy backend\.env.example to backend\.env and fill MONGO_URI + JWT_SECRET.
setlocal
cd /d %~dp0

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org then run this file again.
  pause
  exit /b 1
)

if not exist backend\.env (
  echo backend\.env not found.
  echo Copy backend\.env.example to backend\.env and fill in MONGO_URI and JWT_SECRET first.
  pause
  exit /b 1
)

echo Installing backend packages...
cd backend && call npm install && cd ..
echo Installing frontend packages...
cd frontend && call npm install
echo Building frontend...
set VITE_API_URL=/api
call npm run build
cd ..

echo.
echo Starting Attendify at http://localhost:5000
echo Press Ctrl+C to stop.
start "" http://localhost:5000
cd backend && call npm start
endlocal

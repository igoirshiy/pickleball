@echo off
setlocal
cd /d "%~dp0"

echo ===================================================
echo   Mactan Pickleball Club - Booking System
echo ===================================================
echo.

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo Failed to install dependencies.
    pause
    exit /b 1
  )
)

echo Starting Next.js server...
echo Player Portal: http://localhost:3000
echo Staff Portal:  http://localhost:3000/staff
echo (Press Ctrl+C or close this window to stop the server)
echo.

start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm run dev

pause

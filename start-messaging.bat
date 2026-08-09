@echo off
REM Startup script for the real-time messaging system (Windows)
REM This script starts both the Next.js frontend and the Express + Socket.IO backend

echo 🚀 Starting Social Media Messaging System...

REM Check if MySQL is running
echo 📦 Checking MySQL connection...
mysqladmin ping -h localhost --silent >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ MySQL is not running. Please start MySQL first.
    echo    On Windows: net start mysql80 (or your MySQL service name)
    pause
    exit /b 1
)
echo ✅ MySQL is running

REM Check if database exists
echo 📦 Checking database...
mysql -u root -p%MYSQL_PASSWORD% -e "USE social_media_messaging;" >nul 2>&1
if %errorlevel% neq 0 (
    echo ⚠️  Database 'social_media_messaging' not found. Creating...
    mysql -u root -p%MYSQL_PASSWORD% < .\database\schema.sql
    echo ✅ Database created and schema applied
) else (
    echo ✅ Database exists
)

REM Install dependencies if needed
if not exist node_modules (
    echo 📦 Installing dependencies...
    npm install --legacy-peer-deps
)

REM Build the Express server
echo 🔨 Building Express server...
cd server
if not exist dist (
    npx tsc
)
cd ..

REM Start Express + Socket.IO server in background
echo 🚀 Starting Express + Socket.IO server on port 3001...
start "Express Server" cmd /k "cd server && node dist/index.js"

REM Wait for Express server to start
timeout /t 3 /nobreak >nul

REM Start Next.js development server
echo 🚀 Starting Next.js frontend on port 3000...
start "Next.js Frontend" cmd /k "npm run dev"

echo.
echo ✅ Messaging system is running!
echo    Frontend: http://localhost:3000
echo    Backend API: http://localhost:3001
echo    Socket.IO: ws://localhost:3001
echo.
echo Press Ctrl+C in each window to stop the servers
pause
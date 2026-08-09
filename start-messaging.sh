#!/bin/bash

# Startup script for the real-time messaging system
# This script starts both the Next.js frontend and the Express + Socket.IO backend

set -e

echo "🚀 Starting Social Media Messaging System..."

# Check if MySQL is running
echo "📦 Checking MySQL connection..."
if ! mysqladmin ping -h localhost --silent; then
    echo "❌ MySQL is not running. Please start MySQL first."
    echo "   On macOS: brew services start mysql"
    echo "   On Linux: sudo systemctl start mysql"
    exit 1
fi
echo "✅ MySQL is running"

# Check if database exists
echo "📦 Checking database..."
if ! mysql -u root -p${MYSQL_PASSWORD:-} -e "USE social_media_messaging;" 2>/dev/null; then
    echo "⚠️  Database 'social_media_messaging' not found. Creating..."
    mysql -u root -p${MYSQL_PASSWORD:-} < ./database/schema.sql
    echo "✅ Database created and schema applied"
else
    echo "✅ Database exists"
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install --legacy-peer-deps
fi

# Build the Express server
echo "🔨 Building Express server..."
cd server
if [ ! -d "dist" ]; then
    npx tsc
fi
cd ..

# Start Express + Socket.IO server in background
echo "🚀 Starting Express + Socket.IO server on port 3001..."
cd server
node dist/index.js &
EXPRESS_PID=$!
cd ..

# Wait for Express server to start
sleep 3

# Start Next.js development server
echo "🚀 Starting Next.js frontend on port 3000..."
npm run dev &
NEXT_PID=$!

# Function to cleanup on exit
cleanup() {
    echo ""
    echo "🛑 Shutting down..."
    kill $EXPRESS_PID 2>/dev/null || true
    kill $NEXT_PID 2>/dev/null || true
    wait $EXPRESS_PID 2>/dev/null || true
    wait $NEXT_PID 2>/dev/null || true
    echo "✅ Shutdown complete"
    exit 0
}

trap cleanup SIGINT SIGTERM

echo ""
echo "✅ Messaging system is running!"
echo "   Frontend: http://localhost:3000"
echo "   Backend API: http://localhost:3001"
echo "   Socket.IO: ws://localhost:3001"
echo ""
echo "Press Ctrl+C to stop all servers"

# Wait for processes
wait $EXPRESS_PID $NEXT_PID
#!/bin/bash

# SocialSync - Stop All Services

echo "🛑 Stopping SocialSync Services..."
echo ""

# Stop Backend
if lsof -ti:8000 > /dev/null 2>&1; then
    lsof -ti:8000 | xargs kill -9 2>/dev/null
    echo "✅ Backend stopped"
else
    echo "ℹ️  Backend was not running"
fi

# Stop ngrok
if pgrep -f "ngrok http" > /dev/null; then
    pkill -f "ngrok http" 2>/dev/null
    echo "✅ ngrok stopped"
else
    echo "ℹ️  ngrok was not running"
fi

# Stop Frontend
if lsof -ti:5173 > /dev/null 2>&1; then
    lsof -ti:5173 | xargs kill -9 2>/dev/null
    echo "✅ Frontend stopped"
else
    echo "ℹ️  Frontend was not running"
fi

echo ""
echo "✅ All services stopped!"











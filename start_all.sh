#!/bin/bash

# SocialSync - Start All Services
# This script starts backend, ngrok, and frontend

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "🚀 Starting SocialSync Application"
echo "=================================="
echo ""

# Check if processes are already running
if lsof -ti:8000 > /dev/null 2>&1; then
    echo "⚠️  Backend is already running on port 8000"
    read -p "   Kill and restart? (y/n): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        lsof -ti:8000 | xargs kill -9 2>/dev/null
        sleep 2
    else
        echo "   Keeping existing backend..."
    fi
fi

if lsof -ti:5173 > /dev/null 2>&1; then
    echo "⚠️  Frontend is already running on port 5173"
    read -p "   Kill and restart? (y/n): " -n 1 -r
    echo ""
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        lsof -ti:5173 | xargs kill -9 2>/dev/null
        sleep 2
    else
        echo "   Keeping existing frontend..."
    fi
fi

# Start Backend
echo "1️⃣  Starting Backend Server..."
cd "$SCRIPT_DIR"
python -m uvicorn main:app --host 0.0.0.0 --port 8000 > backend.log 2>&1 &
BACKEND_PID=$!
sleep 3

if curl -s http://localhost:8000/health > /dev/null 2>&1; then
    echo "   ✅ Backend started (PID: $BACKEND_PID)"
else
    echo "   ❌ Backend failed to start. Check backend.log"
    exit 1
fi

# Start ngrok
echo ""
echo "2️⃣  Starting ngrok tunnel..."
if ! command -v ngrok &> /dev/null; then
    echo "   ❌ ngrok is not installed"
    echo "   Install: brew install ngrok"
    echo "   Or download from: https://ngrok.com/download"
    kill $BACKEND_PID 2>/dev/null
    exit 1
fi

ngrok http 8000 > ngrok.log 2>&1 &
NGROK_PID=$!
sleep 5

# Get ngrok URL
NGROK_URL=$(curl -s http://localhost:4040/api/tunnels 2>/dev/null | grep -o 'https://[^"]*\.ngrok[^"]*' | head -1)

if [ -n "$NGROK_URL" ]; then
    echo "   ✅ ngrok started (PID: $NGROK_PID)"
    echo "   🌐 Backend URL: $NGROK_URL"
    
    # Check if frontend config needs updating
    CURRENT_URL=$(grep 'BASE_URL' client/src/config.ts | grep -o 'https://[^"]*' | head -1)
    if [ "$CURRENT_URL" != "$NGROK_URL" ]; then
        echo ""
        echo "   ⚠️  ngrok URL changed!"
        echo "   Old: $CURRENT_URL"
        echo "   New: $NGROK_URL"
        echo ""
        read -p "   Update frontend config? (y/n): " -n 1 -r
        echo ""
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            sed -i '' "s|BASE_URL: \".*\"|BASE_URL: \"$NGROK_URL\"|" client/src/config.ts
            echo "   ✅ Frontend config updated!"
        fi
    fi
else
    echo "   ⚠️  Could not get ngrok URL. Check ngrok.log"
    echo "   ngrok dashboard: http://localhost:4040"
fi

# Start Frontend
echo ""
echo "3️⃣  Starting Frontend..."
cd "$SCRIPT_DIR/client"

if [ ! -d "node_modules" ]; then
    echo "   Installing dependencies..."
    npm install > /dev/null 2>&1
fi

npm run dev > ../frontend.log 2>&1 &
FRONTEND_PID=$!
sleep 3

if curl -s http://localhost:5173 > /dev/null 2>&1; then
    echo "   ✅ Frontend started (PID: $FRONTEND_PID)"
    echo "   🌐 Frontend URL: http://localhost:5173"
else
    echo "   ⚠️  Frontend might still be starting. Check frontend.log"
fi

echo ""
echo "=================================="
echo "✅ All services started!"
echo ""
echo "📋 Service Status:"
echo "   Backend:  http://localhost:8000 (PID: $BACKEND_PID)"
if [ -n "$NGROK_URL" ]; then
    echo "   ngrok:    $NGROK_URL (PID: $NGROK_PID)"
fi
echo "   Frontend: http://localhost:5173 (PID: $FRONTEND_PID)"
echo ""
echo "📝 Logs:"
echo "   Backend:  tail -f backend.log"
echo "   ngrok:    tail -f ngrok.log"
echo "   Frontend: tail -f frontend.log"
echo "   ngrok UI: http://localhost:4040"
echo ""
echo "🛑 To stop all services:"
echo "   kill $BACKEND_PID $NGROK_PID $FRONTEND_PID"
echo ""
echo "   Or run: ./stop_all.sh"
echo ""
echo "🎉 Ready to use! Open http://localhost:5173 in your browser"
echo ""











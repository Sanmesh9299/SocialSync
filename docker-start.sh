#!/bin/bash

# Docker startup script for SocialSync MCP Server

echo "🐳 SocialSync MCP Server - Docker Setup"
echo "========================================"

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker Desktop first."
    exit 1
fi

# Check if .env file exists
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file from template..."
    cp env.example .env
    echo "⚠️  Please edit .env file with your configuration:"
    echo "   - MAKE_WEBHOOK_URL (your Make.com webhook URL)"
    echo "   - SECRET_KEY (generate a random key for encryption)"
    echo "   - CORS_ORIGINS (your frontend URLs)"
    echo ""
    echo "You can generate a secret key with:"
    echo "  python -c 'from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())'"
    echo ""
    read -p "Press Enter after editing .env file to continue..."
fi

# Build the Docker image
echo ""
echo "🔨 Building Docker image..."
docker build -t socialsync-mcp:latest .

if [ $? -ne 0 ]; then
    echo "❌ Docker build failed!"
    exit 1
fi

# Stop and remove existing container if it exists
echo ""
echo "🧹 Cleaning up any existing containers..."
docker stop socialsync-mcp 2>/dev/null
docker rm socialsync-mcp 2>/dev/null

# Run the container
echo ""
echo "🚀 Starting SocialSync MCP Server..."
docker run -d \
    --name socialsync-mcp \
    -p 8000:8000 \
    --env-file .env \
    --restart unless-stopped \
    socialsync-mcp:latest

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Server is running!"
    echo ""
    echo "📍 API Documentation: http://localhost:8000/docs"
    echo "🔍 Health Check: http://localhost:8000/health"
    echo ""
    echo "To view logs: docker logs -f socialsync-mcp"
    echo "To stop: docker stop socialsync-mcp"
    echo "To restart: docker restart socialsync-mcp"
else
    echo "❌ Failed to start container!"
    exit 1
fi




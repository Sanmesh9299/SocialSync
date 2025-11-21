#!/bin/bash

# Quick test script for SocialSync MCP Server
# This script tests basic functionality

BASE_URL="http://localhost:8000"
USER_ID="test_$(date +%s)"
TOPIC="Test Topic"

echo "🧪 SocialSync MCP Server - Quick Test"
echo "======================================"
echo ""

# Test 1: Health Check
echo "1️⃣  Testing Health Check..."
HEALTH=$(curl -s "$BASE_URL/health")
if echo "$HEALTH" | grep -q "healthy"; then
    echo "   ✅ Health check passed"
    echo "   Response: $HEALTH"
else
    echo "   ❌ Health check failed"
    exit 1
fi
echo ""

# Test 2: Connect X (with test credentials)
echo "2️⃣  Testing Connect X..."
CONNECT_RESPONSE=$(curl -s -X POST "$BASE_URL/connect-x" \
    -H "Content-Type: application/json" \
    -d "{
        \"userId\": \"$USER_ID\",
        \"apiKey\": \"test_key\",
        \"apiSecret\": \"test_secret\",
        \"accessToken\": \"test_token\",
        \"accessSecret\": \"test_secret\"
    }")
if echo "$CONNECT_RESPONSE" | grep -q "success"; then
    echo "   ✅ Connect X passed"
else
    echo "   ❌ Connect X failed"
    echo "   Response: $CONNECT_RESPONSE"
fi
echo ""

# Test 3: Generate Content
echo "3️⃣  Testing Generate Content..."
GEN_RESPONSE=$(curl -s -X POST "$BASE_URL/generate-content" \
    -H "Content-Type: application/json" \
    -d "{
        \"userId\": \"$USER_ID\",
        \"topic\": \"$TOPIC\"
    }")
if echo "$GEN_RESPONSE" | grep -q "success\|webhookResponse\|Failed"; then
    echo "   ✅ Generate Content endpoint responded"
    echo "   Note: May fail if MAKE_WEBHOOK_URL not configured"
else
    echo "   ⚠️  Unexpected response"
fi
echo ""

# Test 4: Preview
echo "4️⃣  Testing Preview..."
PREVIEW_RESPONSE=$(curl -s -X POST "$BASE_URL/preview" \
    -H "Content-Type: application/json" \
    -d "{
        \"userId\": \"$USER_ID\",
        \"topic\": \"$TOPIC\",
        \"articleLink\": \"https://example.com/test\",
        \"drafts\": [
            {
                \"content\": \"Test tweet content\",
                \"hashtags\": [\"Test\"],
                \"mentions\": []
            }
        ]
    }")
if echo "$PREVIEW_RESPONSE" | grep -q "success"; then
    echo "   ✅ Preview passed"
else
    echo "   ❌ Preview failed"
    echo "   Response: $PREVIEW_RESPONSE"
fi
echo ""

# Test 5: History
echo "5️⃣  Testing History..."
HISTORY_RESPONSE=$(curl -s "$BASE_URL/history/$USER_ID")
if echo "$HISTORY_RESPONSE" | grep -q "success"; then
    echo "   ✅ History endpoint works"
else
    echo "   ⚠️  Unexpected response: $HISTORY_RESPONSE"
fi
echo ""

echo "======================================"
echo "✨ Quick test complete!"
echo ""
echo "💡 For comprehensive testing:"
echo "   - Run: python test_api.py"
echo "   - Visit: http://localhost:8000/docs"
echo "   - See: test_guide.md for details"




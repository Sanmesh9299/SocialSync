"""
Test script for SocialSync MCP Server
Run this script to test all API endpoints
"""

import asyncio
import httpx
import json
from datetime import datetime

# Configuration
BASE_URL = "http://localhost:8000"
TEST_USER_ID = "test_user_123"
TEST_TOPIC = "Artificial Intelligence in Healthcare"

# Test data
X_CREDENTIALS = {
    "userId": TEST_USER_ID,
    "apiKey": "test_api_key",
    "apiSecret": "test_api_secret",
    "accessToken": "test_access_token",
    "accessSecret": "test_access_secret"
}

async def test_health_check():
    """Test health check endpoint"""
    print("🔍 Testing health check...")
    async with httpx.AsyncClient() as client:
        response = await client.get(f"{BASE_URL}/health")
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        return response.status_code == 200

async def test_connect_x():
    """Test X account connection"""
    print("\n🔗 Testing X account connection...")
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{BASE_URL}/connect-x",
            json=X_CREDENTIALS
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        return response.status_code == 200

async def test_generate_content():
    """Test content generation"""
    print("\n📝 Testing content generation...")
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{BASE_URL}/generate-content",
            json={
                "userId": TEST_USER_ID,
                "topic": TEST_TOPIC
            }
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        return response.status_code == 200

async def test_preview():
    """Test tweet preview"""
    print("\n👀 Testing tweet preview...")
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{BASE_URL}/preview",
            json={
                "userId": TEST_USER_ID,
                "topic": TEST_TOPIC,
                "articleLink": "https://example.com/ai-healthcare-article",
                "drafts": [
                    {
                        "content": "Exciting developments in AI-powered healthcare! 🏥🤖",
                        "hashtags": ["AI", "Healthcare", "Technology"],
                        "mentions": []
                    },
                    {
                        "content": "How AI is revolutionizing medical diagnosis and treatment",
                        "hashtags": ["MedicalAI", "Innovation"],
                        "mentions": ["@OpenAI", "@GoogleAI"]
                    },
                    {
                        "content": "The future of healthcare is here with AI-driven solutions",
                        "hashtags": ["FutureOfHealthcare", "AI"],
                        "mentions": []
                    }
                ]
            }
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        return response.status_code == 200

async def test_approve():
    """Test tweet approval (will fail without real X credentials)"""
    print("\n✅ Testing tweet approval...")
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{BASE_URL}/approve",
            json={
                "userId": TEST_USER_ID,
                "choice": 0
            }
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        # This will likely fail with 401 due to test credentials
        return response.status_code in [200, 401]

async def test_analytics():
    """Test analytics endpoint"""
    print("\n📊 Testing analytics...")
    async with httpx.AsyncClient() as client:
        response = await client.get(f"{BASE_URL}/analytics/{TEST_USER_ID}")
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        return response.status_code == 200

async def test_history():
    """Test history endpoint"""
    print("\n📚 Testing history...")
    async with httpx.AsyncClient() as client:
        response = await client.get(f"{BASE_URL}/history/{TEST_USER_ID}")
        print(f"Status: {response.status_code}")
        print(f"Response: {response.json()}")
        return response.status_code == 200

async def run_all_tests():
    """Run all tests"""
    print("🚀 Starting SocialSync MCP Server Tests")
    print("=" * 50)
    
    tests = [
        ("Health Check", test_health_check),
        ("Connect X", test_connect_x),
        ("Generate Content", test_generate_content),
        ("Preview", test_preview),
        ("Approve", test_approve),
        ("Analytics", test_analytics),
        ("History", test_history)
    ]
    
    results = []
    
    for test_name, test_func in tests:
        try:
            result = await test_func()
            results.append((test_name, result))
            status = "✅ PASS" if result else "❌ FAIL"
            print(f"{status} - {test_name}")
        except Exception as e:
            results.append((test_name, False))
            print(f"❌ FAIL - {test_name}: {str(e)}")
    
    print("\n" + "=" * 50)
    print("📋 Test Results Summary:")
    passed = sum(1 for _, result in results if result)
    total = len(results)
    
    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status} - {test_name}")
    
    print(f"\n🎯 Overall: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All tests passed!")
    else:
        print("⚠️  Some tests failed. Check the output above for details.")

if __name__ == "__main__":
    print("Make sure the SocialSync MCP Server is running on http://localhost:8000")
    print("You can start it with: python main.py")
    print()
    
    try:
        asyncio.run(run_all_tests())
    except KeyboardInterrupt:
        print("\n🛑 Tests interrupted by user")
    except Exception as e:
        print(f"\n💥 Test runner error: {e}")


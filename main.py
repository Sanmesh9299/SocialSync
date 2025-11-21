"""
SocialSync MCP Server
A FastAPI-based MCP server for managing user sessions, handling Make.com webhooks,
and posting tweets automatically on X (Twitter) after user approval.
"""

import os
import json
import asyncio
import logging
import hmac
import hashlib
import base64
import urllib.parse
import time
import secrets
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any
from contextlib import asynccontextmanager

import httpx
import redis
from fastapi import FastAPI, HTTPException, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, model_validator
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from cryptography.fernet import Fernet
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Rate limiter
limiter = Limiter(key_func=get_remote_address)

# Pydantic Models
class GenerateContentRequest(BaseModel):
    userId: str = Field(..., description="Unique user identifier")
    topic: str = Field(..., description="Topic for content generation")
    numDrafts: int = Field(default=3, ge=1, le=3, description="Number of tweet drafts to generate (1-3)")

class TweetDraft(BaseModel):
    content: str = Field(..., description="Tweet content")
    hashtags: List[str] = Field(default=[], description="List of hashtags")
    mentions: List[str] = Field(default=[], description="List of user mentions")

class PreviewRequest(BaseModel):
    userId: str = Field(..., description="Unique user identifier")
    topic: str = Field(..., description="Topic for the content")
    articleLink: str = Field(..., description="Link to the generated article")
    drafts: List[TweetDraft] = Field(..., description="List of tweet drafts")

    @model_validator(mode="before")
    def ensure_drafts_list(cls, values: Dict[str, Any]) -> Dict[str, Any]:
        drafts = values.get("drafts")
        if isinstance(drafts, dict):
            values["drafts"] = [drafts]
        return values

class ApproveRequest(BaseModel):
    userId: str = Field(..., description="Unique user identifier")
    choice: int = Field(..., ge=0, description="Index of the chosen tweet draft")

class ConnectXRequest(BaseModel):
    userId: str = Field(..., description="Unique user identifier")
    apiKey: str = Field(..., description="X API Key")
    apiSecret: str = Field(..., description="X API Secret")
    accessToken: str = Field(..., description="X Access Token")
    accessSecret: str = Field(..., description="X Access Secret")
    bearerToken: Optional[str] = Field(None, description="X Bearer Token (optional, for read operations)")

class XCredentials(BaseModel):
    apiKey: str
    apiSecret: str
    accessToken: str
    accessSecret: str
    bearerToken: Optional[str] = None
    connected_at: datetime

class TweetMetrics(BaseModel):
    tweetId: str
    likes: int
    retweets: int
    impressions: int
    replies: int
    created_at: datetime

class PostingHistory(BaseModel):
    tweetId: str
    content: str
    posted_at: datetime
    metrics: Optional[TweetMetrics] = None

# In-memory storage (fallback when Redis is not available)
class InMemoryStorage:
    def __init__(self):
        self.tweet_drafts: Dict[str, PreviewRequest] = {}
        self.user_credentials: Dict[str, XCredentials] = {}
        self.posting_history: Dict[str, List[PostingHistory]] = {}
        self.encryption_key = os.getenv('SECRET_KEY', 'default-key-change-in-production')
        # Generate a key from SECRET_KEY or use a default
        try:
            key = Fernet.generate_key() if not self.encryption_key else self.encryption_key.encode()
            if len(key) != 44:  # Fernet keys must be 44 bytes (base64)
                key = Fernet.generate_key()
            self.cipher = Fernet(key)
        except Exception:
            self.cipher = Fernet(Fernet.generate_key())
    
    def store_draft(self, user_id: str, preview_data: PreviewRequest):
        self.tweet_drafts[user_id] = preview_data
        logger.info(f"Stored tweet draft for user {user_id}")
    
    def get_draft(self, user_id: str) -> Optional[PreviewRequest]:
        return self.tweet_drafts.get(user_id)
    
    def store_credentials(self, user_id: str, credentials: XCredentials):
        # Encrypt sensitive data
        encrypted_credentials = XCredentials(
            apiKey=self.cipher.encrypt(credentials.apiKey.encode()).decode(),
            apiSecret=self.cipher.encrypt(credentials.apiSecret.encode()).decode(),
            accessToken=self.cipher.encrypt(credentials.accessToken.encode()).decode(),
            accessSecret=self.cipher.encrypt(credentials.accessSecret.encode()).decode(),
            bearerToken=self.cipher.encrypt(credentials.bearerToken.encode()).decode() if credentials.bearerToken else None,
            connected_at=credentials.connected_at
        )
        self.user_credentials[user_id] = encrypted_credentials
        logger.info(f"Stored encrypted credentials for user {user_id}")
    
    def get_credentials(self, user_id: str) -> Optional[XCredentials]:
        encrypted_creds = self.user_credentials.get(user_id)
        if not encrypted_creds:
            return None
        
        # Decrypt credentials
        return XCredentials(
            apiKey=self.cipher.decrypt(encrypted_creds.apiKey.encode()).decode(),
            apiSecret=self.cipher.decrypt(encrypted_creds.apiSecret.encode()).decode(),
            accessToken=self.cipher.decrypt(encrypted_creds.accessToken.encode()).decode(),
            accessSecret=self.cipher.decrypt(encrypted_creds.accessSecret.encode()).decode(),
            bearerToken=self.cipher.decrypt(encrypted_creds.bearerToken.encode()).decode() if encrypted_creds.bearerToken else None,
            connected_at=encrypted_creds.connected_at
        )
    
    def add_posting_history(self, user_id: str, history: PostingHistory):
        if user_id not in self.posting_history:
            self.posting_history[user_id] = []
        self.posting_history[user_id].append(history)
        logger.info(f"Added posting history for user {user_id}")

# Initialize storage
storage = InMemoryStorage()

# Redis connection (optional)
redis_client = None
try:
    redis_url = os.getenv('REDIS_URL', 'redis://localhost:6379')
    redis_password = os.getenv('REDIS_PASSWORD')
    redis_client = redis.from_url(redis_url, password=redis_password, decode_responses=True)
    redis_client.ping()
    logger.info("Connected to Redis")
except Exception as e:
    logger.warning(f"Redis not available, using in-memory storage: {e}")

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan manager"""
    logger.info("Starting SocialSync MCP Server")
    yield
    logger.info("Shutting down SocialSync MCP Server")

# Initialize FastAPI app
app = FastAPI(
    title="SocialSync MCP Server",
    description="MCP server for managing user sessions, handling Make.com webhooks, and posting tweets on X",
    version="1.0.0",
    lifespan=lifespan
)

# Add CORS middleware
cors_origins_str = os.getenv('CORS_ORIGINS', 'http://localhost:3000,http://localhost:5173')
# Strip whitespace from each origin
cors_origins = [origin.strip() for origin in cors_origins_str.split(',') if origin.strip()]
logger.info(f"CORS origins configured: {cors_origins}")
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Add rate limiting
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# X API Integration - OAuth 1.0a Helper
def generate_oauth_signature(url: str, method: str, consumer_secret: str, token_secret: str, 
                            oauth_params: Dict[str, str]) -> str:
    """Generate OAuth 1.0a signature"""
    # RFC 3986 percent encoding
    def percent_encode(s: str) -> str:
        return urllib.parse.quote(str(s), safe='')
    
    # Create parameter string (sorted and percent-encoded)
    params = {**oauth_params}
    param_pairs = sorted([(percent_encode(k), percent_encode(v)) for k, v in params.items()])
    param_string = '&'.join([f"{k}={v}" for k, v in param_pairs])
    
    # Create signature base string
    signature_base_string = f"{method}&{percent_encode(url)}&{percent_encode(param_string)}"
    
    # Create signing key
    signing_key = f"{percent_encode(consumer_secret)}&{percent_encode(token_secret)}"
    
    # Generate signature
    signature = hmac.new(
        signing_key.encode('utf-8'),
        signature_base_string.encode('utf-8'),
        hashlib.sha1
    ).digest()
    
    return base64.b64encode(signature).decode('utf-8')

def generate_oauth_header(url: str, method: str, api_key: str, api_secret: str,
                         access_token: str, access_secret: str) -> str:
    """Generate OAuth 1.0a Authorization header"""
    oauth_params = {
        'oauth_consumer_key': api_key,
        'oauth_token': access_token,
        'oauth_signature_method': 'HMAC-SHA1',
        'oauth_timestamp': str(int(time.time())),
        'oauth_nonce': ''.join(secrets.choice('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') for _ in range(16)),
        'oauth_version': '1.0'
    }
    
    # Generate signature
    signature = generate_oauth_signature(url, method, api_secret, access_secret, oauth_params)
    oauth_params['oauth_signature'] = signature
    
    # Build authorization header (RFC 3986 encoding)
    def percent_encode(s: str) -> str:
        return urllib.parse.quote(str(s), safe='')
    
    auth_header = 'OAuth ' + ', '.join([f'{k}="{percent_encode(v)}"' 
                                       for k, v in sorted(oauth_params.items())])
    
    return auth_header

# X API Integration
class XAPIClient:
    def __init__(self, credentials: XCredentials):
        self.credentials = credentials
        self.base_url = "https://api.twitter.com/2"
    
    async def post_tweet(self, content: str) -> Dict[str, Any]:
        """Post a tweet using X API v2 with OAuth 1.0a"""
        url = f"{self.base_url}/tweets"
        
        # Generate OAuth 1.0a header
        auth_header = generate_oauth_header(
            url=url,
            method="POST",
            api_key=self.credentials.apiKey,
            api_secret=self.credentials.apiSecret,
            access_token=self.credentials.accessToken,
            access_secret=self.credentials.accessSecret
        )
        
        headers = {
            "Authorization": auth_header,
            "Content-Type": "application/json"
        }
        
        payload = {
            "text": content
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(url, json=payload, headers=headers)
                response.raise_for_status()
                return response.json()
            except httpx.HTTPError as e:
                error_detail = str(e)
                if hasattr(e, 'response') and e.response is not None:
                    try:
                        error_body = e.response.json()
                        error_detail = error_body.get('detail', str(e))
                    except:
                        error_detail = e.response.text if hasattr(e.response, 'text') else str(e)
                logger.error(f"Error posting tweet: {error_detail}")
                raise HTTPException(status_code=e.response.status_code if hasattr(e, 'response') and e.response else 400, 
                                  detail=f"Failed to post tweet: {error_detail}")
    
    async def get_tweet_metrics(self, tweet_id: str) -> TweetMetrics:
        """Get tweet metrics using X API v2"""
        url = f"{self.base_url}/tweets/{tweet_id}"
        params = {
            "tweet.fields": "public_metrics,created_at"
        }
        # Use Bearer token if available (faster for read operations), otherwise use access token
        bearer_token = self.credentials.bearerToken or self.credentials.accessToken
        headers = {
            "Authorization": f"Bearer {bearer_token}"
        }
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.get(url, params=params, headers=headers)
                response.raise_for_status()
                data = response.json()
                
                metrics = data.get('data', {}).get('public_metrics', {})
                return TweetMetrics(
                    tweetId=tweet_id,
                    likes=metrics.get('like_count', 0),
                    retweets=metrics.get('retweet_count', 0),
                    impressions=metrics.get('impression_count', 0),
                    replies=metrics.get('reply_count', 0),
                    created_at=datetime.fromisoformat(data.get('data', {}).get('created_at', '').replace('Z', '+00:00'))
                )
            except httpx.HTTPError as e:
                logger.error(f"Error fetching tweet metrics: {e}")
                raise HTTPException(status_code=400, detail=f"Failed to fetch tweet metrics: {str(e)}")

# Make.com Integration
async def trigger_make_webhook(user_id: str, topic: str, num_drafts: int = 3) -> Dict[str, Any]:
    """Trigger Make.com webhook for content generation"""
    webhook_url = os.getenv('MAKE_WEBHOOK_URL')
    if not webhook_url:
        raise HTTPException(status_code=500, detail="Make.com webhook URL not configured")
    
    payload = {
        "userId": user_id,
        "topic": topic,
        "numDrafts": num_drafts,
        "timestamp": datetime.utcnow().isoformat()
    }
    
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {os.getenv('MAKE_API_KEY', '')}"
    }
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(webhook_url, json=payload, headers=headers)
            response.raise_for_status()
            logger.info(f"Successfully triggered Make.com webhook for user {user_id}")
            # Make.com webhook might return empty body or non-JSON response
            try:
                return response.json() if response.content else {"status": "accepted", "message": "Webhook triggered successfully"}
            except json.JSONDecodeError:
                # Non-JSON response (like "Accepted") is fine
                return {"status": "accepted", "message": "Webhook triggered successfully", "response_text": response.text[:100]}
        except httpx.HTTPError as e:
            logger.error(f"Error triggering Make.com webhook: {e}")
            raise HTTPException(status_code=400, detail=f"Failed to trigger content generation: {str(e)}")

# API Routes
@app.post("/generate-content")
@limiter.limit("10/minute")
async def generate_content(data: GenerateContentRequest, request: Request):
    """Generate content by triggering Make.com webhook"""
    logger.info(f"Generate content request for user {data.userId} with topic: {data.topic}, numDrafts: {data.numDrafts}")
    
    try:
        result = await trigger_make_webhook(data.userId, data.topic, data.numDrafts)
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": f"Content generation triggered successfully for {data.numDrafts} draft(s)",
                "userId": data.userId,
                "topic": data.topic,
                "numDrafts": data.numDrafts,
                "webhookResponse": result
            }
        )
    except Exception as e:
        logger.error(f"Error in generate_content: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/preview")
@limiter.limit("20/minute")
async def preview_tweets(data: PreviewRequest, request: Request):
    """Store tweet drafts from Make.com and notify frontend"""
    logger.info(f"Preview request for user {data.userId} with {len(data.drafts)} drafts")
    
    try:
        # Store drafts in memory
        storage.store_draft(data.userId, data)
        
        # In a real implementation, you would notify the frontend via WebSocket
        # For now, we'll just return the stored drafts
        
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": "Tweet drafts stored successfully",
                "userId": data.userId,
                "drafts": [{"content": draft.content, "hashtags": draft.hashtags, "mentions": draft.mentions} 
                          for draft in data.drafts],
                "articleLink": data.articleLink
            }
        )
    except Exception as e:
        logger.error(f"Error in preview_tweets: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/approve")
@limiter.limit("10/minute")
async def approve_tweet(data: ApproveRequest, request: Request):
    """Approve and post selected tweet draft"""
    logger.info(f"Approve request for user {data.userId}, choice: {data.choice}")
    
    try:
        # Get stored draft
        draft_data = storage.get_draft(data.userId)
        if not draft_data:
            raise HTTPException(status_code=404, detail="No tweet drafts found for user")
        
        if data.choice >= len(draft_data.drafts):
            raise HTTPException(status_code=400, detail="Invalid draft choice")
        
        # Get user credentials
        credentials = storage.get_credentials(data.userId)
        if not credentials:
            raise HTTPException(status_code=401, detail="X API credentials not found. Please connect your X account first.")
        
        # Get selected draft
        selected_draft = draft_data.drafts[data.choice]
        tweet_content = selected_draft.content
        
        # Add hashtags and mentions
        if selected_draft.hashtags:
            tweet_content += " " + " ".join([f"#{tag}" for tag in selected_draft.hashtags])
        if selected_draft.mentions:
            tweet_content += " " + " ".join([f"@{mention}" for mention in selected_draft.mentions])
        
        # Post tweet
        x_client = XAPIClient(credentials)
        tweet_result = await x_client.post_tweet(tweet_content)
        
        tweet_id = tweet_result.get('data', {}).get('id')
        if not tweet_id:
            raise HTTPException(status_code=400, detail="Failed to get tweet ID from X API response")
        
        # Store in posting history
        history = PostingHistory(
            tweetId=tweet_id,
            content=tweet_content,
            posted_at=datetime.utcnow()
        )
        storage.add_posting_history(data.userId, history)
        
        # Clean up stored draft
        if data.userId in storage.tweet_drafts:
            del storage.tweet_drafts[data.userId]
        
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": "Tweet posted successfully",
                "tweetId": tweet_id,
                "content": tweet_content,
                "url": f"https://twitter.com/user/status/{tweet_id}"
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in approve_tweet: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/connect-x")
@limiter.limit("5/minute")
async def connect_x(data: ConnectXRequest, request: Request):
    """Store X API credentials for user"""
    logger.info(f"Connect X request for user {data.userId}")
    
    try:
        credentials = XCredentials(
            apiKey=data.apiKey,
            apiSecret=data.apiSecret,
            accessToken=data.accessToken,
            accessSecret=data.accessSecret,
            bearerToken=data.bearerToken,
            connected_at=datetime.utcnow()
        )
        
        storage.store_credentials(data.userId, credentials)
        
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": "X API credentials stored successfully",
                "userId": data.userId,
                "connectedAt": credentials.connected_at.isoformat()
            }
        )
    except Exception as e:
        logger.error(f"Error in connect_x: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/analytics/{user_id}")
@limiter.limit("30/minute")
async def get_analytics(request: Request, user_id: str):
    """Get tweet analytics for user"""
    logger.info(f"Analytics request for user {user_id}")
    
    try:
        credentials = storage.get_credentials(user_id)
        if not credentials:
            raise HTTPException(status_code=401, detail="X API credentials not found")
        
        # Get posting history
        history = storage.posting_history.get(user_id, [])
        if not history:
            return JSONResponse(
                status_code=200,
                content={
                    "success": True,
                    "message": "No posting history found",
                    "analytics": []
                }
            )
        
        # Fetch metrics for recent tweets
        x_client = XAPIClient(credentials)
        analytics = []
        
        for post in history[-10:]:  # Get metrics for last 10 tweets
            try:
                metrics = await x_client.get_tweet_metrics(post.tweetId)
                analytics.append({
                    "tweetId": post.tweetId,
                    "content": post.content,
                    "postedAt": post.posted_at.isoformat(),
                    "metrics": {
                        "likes": metrics.likes,
                        "retweets": metrics.retweets,
                        "impressions": metrics.impressions,
                        "replies": metrics.replies
                    }
                })
            except Exception as e:
                logger.warning(f"Could not fetch metrics for tweet {post.tweetId}: {e}")
                analytics.append({
                    "tweetId": post.tweetId,
                    "content": post.content,
                    "postedAt": post.posted_at.isoformat(),
                    "metrics": None,
                    "error": str(e)
                })
        
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "analytics": analytics
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in get_analytics: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/drafts/{user_id}")
@limiter.limit("30/minute")
async def get_drafts(request: Request, user_id: str):
    """Get stored tweet drafts for user (for chatbot polling)"""
    logger.info(f"Drafts request for user {user_id}")
    
    try:
        draft_data = storage.get_draft(user_id)
        if not draft_data:
            return JSONResponse(
                status_code=200,
                content={
                    "success": False,
                    "message": "No drafts found",
                    "drafts": []
                }
            )
        
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "drafts": [
                    {
                        "content": draft.content,
                        "hashtags": draft.hashtags,
                        "mentions": draft.mentions
                    }
                    for draft in draft_data.drafts
                ],
                "topic": draft_data.topic,
                "articleLink": draft_data.articleLink
            }
        )
    except Exception as e:
        logger.error(f"Error in get_drafts: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/history/{user_id}")
@limiter.limit("30/minute")
async def get_history(request: Request, user_id: str):
    """Get user's posting history"""
    logger.info(f"History request for user {user_id}")
    
    try:
        history = storage.posting_history.get(user_id, [])
        
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "history": [
                    {
                        "tweetId": post.tweetId,
                        "content": post.content,
                        "postedAt": post.posted_at.isoformat(),
                        "url": f"https://twitter.com/user/status/{post.tweetId}"
                    }
                    for post in history
                ]
            }
        )
    except Exception as e:
        logger.error(f"Error in get_history: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

if __name__ == "__main__":
    import uvicorn
    
    host = os.getenv('HOST', '0.0.0.0')
    port = int(os.getenv('PORT', 8000))
    debug = os.getenv('DEBUG', 'False').lower() == 'true'
    
    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=debug,
        log_level="info"
    )

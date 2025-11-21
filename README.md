# SocialSync MCP Server

A FastAPI-based MCP (Model Context Protocol) server for managing user sessions, handling Make.com webhooks, and posting tweets automatically on X (Twitter) after user approval.

## Features

- **Content Generation**: Triggers Make.com webhooks for AI-powered content creation
- **Tweet Management**: Stores, previews, and posts tweets with user approval
- **X API Integration**: Full integration with X (Twitter) API v2 for posting and analytics
- **Secure Credential Storage**: Encrypted storage of user API credentials
- **Rate Limiting**: Built-in rate limiting for API protection
- **CORS Support**: Configured for Replit frontend integration
- **Comprehensive Logging**: Detailed logging for all operations
- **Health Monitoring**: Health check endpoints for monitoring

## API Endpoints

### POST /generate-content
Triggers Make.com webhook for content generation.

**Request Body:**
```json
{
  "userId": "string",
  "topic": "string"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Content generation triggered successfully",
  "userId": "string",
  "topic": "string",
  "webhookResponse": {}
}
```

### POST /preview
Receives tweet drafts from Make.com and stores them temporarily.

**Request Body:**
```json
{
  "userId": "string",
  "topic": "string",
  "articleLink": "string",
  "drafts": [
    {
      "content": "string",
      "hashtags": ["string"],
      "mentions": ["string"]
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "message": "Tweet drafts stored successfully",
  "userId": "string",
  "drafts": [],
  "articleLink": "string"
}
```

### POST /approve
Posts the selected tweet draft to X (Twitter).

**Request Body:**
```json
{
  "userId": "string",
  "choice": 0
}
```

**Response:**
```json
{
  "success": true,
  "message": "Tweet posted successfully",
  "tweetId": "string",
  "content": "string",
  "url": "string"
}
```

### POST /connect-x
Stores X API credentials for a user.

**Request Body:**
```json
{
  "userId": "string",
  "apiKey": "string",
  "apiSecret": "string",
  "accessToken": "string",
  "accessSecret": "string"
}
```

**Response:**
```json
{
  "success": true,
  "message": "X API credentials stored successfully",
  "userId": "string",
  "connectedAt": "2024-01-01T00:00:00Z"
}
```

### GET /analytics/{user_id}
Fetches tweet metrics and analytics.

**Response:**
```json
{
  "success": true,
  "analytics": [
    {
      "tweetId": "string",
      "content": "string",
      "postedAt": "2024-01-01T00:00:00Z",
      "metrics": {
        "likes": 0,
        "retweets": 0,
        "impressions": 0,
        "replies": 0
      }
    }
  ]
}
```

### GET /history/{user_id}
Returns user's posting history.

**Response:**
```json
{
  "success": true,
  "history": [
    {
      "tweetId": "string",
      "content": "string",
      "postedAt": "2024-01-01T00:00:00Z",
      "url": "string"
    }
  ]
}
```

### GET /health
Health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

## Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd capstone
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

3. **Set up environment variables:**
   ```bash
   cp env.example .env
   # Edit .env with your configuration
   ```

4. **Run the server:**
   ```bash
   python main.py
   ```

   Or with uvicorn directly:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```

## Environment Variables

Create a `.env` file with the following variables:

```env
# Make.com Webhook Configuration
MAKE_WEBHOOK_URL=https://hook.eu1.make.com/your-webhook-id
MAKE_API_KEY=your_make_api_key

# Redis Configuration (optional)
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=

# Server Configuration
HOST=0.0.0.0
PORT=8000
DEBUG=True

# Security
SECRET_KEY=your-secret-key-for-encryption
CORS_ORIGINS=http://localhost:3000,https://your-replit-app.replit.dev

# Rate Limiting
RATE_LIMIT_PER_MINUTE=60
```

## X (Twitter) API Setup

1. **Create a Twitter Developer Account:**
   - Go to [developer.twitter.com](https://developer.twitter.com)
   - Apply for a developer account
   - Create a new app

2. **Get API Credentials:**
   - API Key (Consumer Key)
   - API Secret (Consumer Secret)
   - Access Token
   - Access Token Secret

3. **Configure App Permissions:**
   - Enable "Read and Write" permissions
   - Enable "Read and Write" for Direct Messages (if needed)

## Make.com Integration

1. **Import the Scenario:**
   - Use the provided `socialsync_makeflow.json` file to import the complete workflow
   - In Make.com, go to "Scenarios" → "Import" → select `socialsync_makeflow.json`
   - The scenario includes 7 modules connected sequentially:
     1. **Webhook** - Receives `{ topic, userId }` from MCP
     2. **HTTP** - Searches articles using Serper API
     3. **Google Vertex AI (Gemini)** - Chooses the best article link
     4. **HTTP** - Fetches article content via ScraperAPI
     5. **Google Vertex AI (Gemini)** - Generates 3 tweet drafts
     6. **Google Sheets** - Logs results for audit
     7. **HTTP** - Sends preview to MCP `/preview` endpoint

2. **Configure API Keys:**
   - Replace `YOUR_SERPER_API_KEY` with your Serper API key
   - Replace `YOUR_SCRAPER_API_KEY` with your ScraperAPI key
   - Replace `YOUR_SPREADSHEET_ID` with your Google Sheets ID
   - Update the MCP server URL in module 7 to your deployment URL

3. **Webhook Configuration:**
   - The webhook should accept `userId` and `topic` parameters
   - It should return tweet drafts in the format expected by `/preview`

## Usage Examples

### 1. Connect X Account
```bash
curl -X POST "http://localhost:8000/connect-x" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "apiKey": "your_api_key",
    "apiSecret": "your_api_secret",
    "accessToken": "your_access_token",
    "accessSecret": "your_access_secret"
  }'
```

### 2. Generate Content
```bash
curl -X POST "http://localhost:8000/generate-content" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "topic": "Artificial Intelligence"
  }'
```

### 3. Preview Tweet Drafts
```bash
curl -X POST "http://localhost:8000/preview" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "topic": "Artificial Intelligence",
    "articleLink": "https://example.com/article",
    "drafts": [
      {
        "content": "Exciting developments in AI!",
        "hashtags": ["AI", "Technology"],
        "mentions": []
      }
    ]
  }'
```

### 4. Approve and Post Tweet
```bash
curl -X POST "http://localhost:8000/approve" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "choice": 0
  }'
```

## Security Features

- **Encrypted Credential Storage**: All X API credentials are encrypted using Fernet encryption
- **Rate Limiting**: Built-in rate limiting to prevent abuse
- **CORS Protection**: Configurable CORS origins for frontend security
- **Input Validation**: Pydantic models for request validation
- **Error Handling**: Comprehensive error handling and logging

## Monitoring and Logging

- **Structured Logging**: All operations are logged with timestamps and context
- **Health Checks**: Built-in health check endpoint for monitoring
- **Error Tracking**: Detailed error logging for debugging

## Development

### Running in Development Mode
```bash
DEBUG=True python main.py
```

### API Documentation
Once the server is running, visit:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### Testing
```bash
# Test health endpoint
curl http://localhost:8000/health

# Test with Postman or similar tool
# Import the OpenAPI spec from /openapi.json
```

## Deployment

### Docker Deployment
```dockerfile
FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .
EXPOSE 8000

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

### Environment-Specific Configuration
- **Development**: Use in-memory storage, debug logging
- **Production**: Use Redis for persistence, structured logging
- **Staging**: Use separate Make.com webhook URLs

## Troubleshooting

### Common Issues

1. **Redis Connection Failed**
   - The server will fall back to in-memory storage
   - Check Redis configuration in `.env`

2. **X API Authentication Failed**
   - Verify API credentials are correct
   - Check app permissions in Twitter Developer Portal

3. **Make.com Webhook Not Responding**
   - Verify webhook URL is correct
   - Check Make.com scenario is active
   - Verify API key if required

4. **CORS Errors**
   - Add your frontend domain to `CORS_ORIGINS` in `.env`
   - Ensure frontend is making requests to the correct server URL

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.


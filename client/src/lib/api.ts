import { API_CONFIG } from '../config';

// Types
export interface HealthResponse {
  status: string;
  timestamp?: string;
}

export interface ConnectXRequest {
  userId: string;
  apiKey: string;
  apiSecret: string;
  accessToken: string;
  accessSecret: string;
  bearerToken?: string;
}

export interface ConnectXResponse {
  success: boolean;
  message: string;
  userId?: string;
  connectedAt?: string;
}

export interface GenerateContentRequest {
  userId: string;
  topic: string;
  numDrafts?: number; // Number of drafts to generate (1-3), defaults to 3
}

export interface GenerateContentResponse {
  success: boolean;
  message: string;
  userId?: string;
  topic?: string;
  webhookResponse?: any;
}

export interface TweetDraft {
  content: string;
  hashtags: string[];
  mentions: string[];
}

export interface DraftsResponse {
  success: boolean;
  drafts: TweetDraft[];
  topic?: string;
  articleLink?: string;
  message?: string;
}

export interface ApproveRequest {
  userId: string;
  choice: number;
}

export interface ApproveResponse {
  success: boolean;
  message: string;
  tweetId?: string;
  content?: string;
  url?: string;
}

export interface HistoryItem {
  tweetId: string;
  content: string;
  postedAt: string;
  url: string;
}

export interface HistoryResponse {
  success: boolean;
  history: HistoryItem[];
}

export interface TweetMetrics {
  likes: number;
  retweets: number;
  impressions: number;
  replies: number;
}

export interface AnalyticsItem {
  tweetId: string;
  content: string;
  postedAt: string;
  metrics: TweetMetrics | null;
  error?: string;
}

export interface AnalyticsResponse {
  success: boolean;
  analytics: AnalyticsItem[];
}

class ApiService {
  private baseURL: string;
  private timeout: number;

  constructor() {
    this.baseURL = API_CONFIG.BASE_URL;
    this.timeout = API_CONFIG.TIMEOUT;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'true', // Bypass ngrok warning page
          ...options.headers,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Check if response is JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('Received non-JSON response:', text.substring(0, 200));
        
        // Check if it's ngrok warning page
        if (text.includes('ngrok') || text.includes('<!DOCTYPE')) {
          throw new Error('ngrok warning page detected. Please visit the ngrok URL in your browser first to accept the warning, or use ngrok with --domain flag for a static domain.');
        }
        
        throw new Error('Server returned HTML instead of JSON. Check CORS configuration or ngrok status.');
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          (data as any).detail || (data as any).message || `HTTP ${response.status}`
        );
      }

      return data as T;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new Error('Request timeout. Please try again.');
        }
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
          throw new Error('Network error. Please check your connection and backend URL.');
        }
      }
      throw error;
    }
  }

  async healthCheck(): Promise<HealthResponse> {
    return this.request<HealthResponse>(API_CONFIG.ENDPOINTS.HEALTH);
  }

  async connectX(data: ConnectXRequest): Promise<ConnectXResponse> {
    return this.request<ConnectXResponse>(API_CONFIG.ENDPOINTS.CONNECT_X, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async generateContent(data: GenerateContentRequest): Promise<GenerateContentResponse> {
    return this.request<GenerateContentResponse>(API_CONFIG.ENDPOINTS.GENERATE_CONTENT, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getDrafts(userId: string): Promise<DraftsResponse> {
    return this.request<DraftsResponse>(API_CONFIG.ENDPOINTS.GET_DRAFTS(userId));
  }

  async approve(data: ApproveRequest): Promise<ApproveResponse> {
    return this.request<ApproveResponse>(API_CONFIG.ENDPOINTS.APPROVE, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getHistory(userId: string): Promise<HistoryResponse> {
    return this.request<HistoryResponse>(API_CONFIG.ENDPOINTS.GET_HISTORY(userId));
  }

  async getAnalytics(userId: string): Promise<AnalyticsResponse> {
    return this.request<AnalyticsResponse>(API_CONFIG.ENDPOINTS.GET_ANALYTICS(userId));
  }

  async pollForDrafts(
    userId: string,
    onProgress?: (attempt: number, maxAttempts: number) => void
  ): Promise<DraftsResponse> {
    const maxAttempts = API_CONFIG.MAX_POLLING_ATTEMPTS;
    let attempts = 0;

    const poll = async (): Promise<DraftsResponse> => {
      if (attempts >= maxAttempts) {
        throw new Error(
          'Timeout: Drafts not received after 60 seconds. Please try again.'
        );
      }

      attempts++;

      if (onProgress) {
        onProgress(attempts, maxAttempts);
      }

      try {
        const data = await this.getDrafts(userId);

        if (data.success && data.drafts && data.drafts.length > 0) {
          return data;
        }

        // Wait before next poll
        await new Promise((resolve) =>
          setTimeout(resolve, API_CONFIG.POLLING_INTERVAL)
        );
        return poll();
      } catch (error) {
        // If it's a network error, retry
        if (
          error instanceof Error &&
          (error.message.includes('Network error') ||
            error.message.includes('Failed to fetch'))
        ) {
          await new Promise((resolve) =>
            setTimeout(resolve, API_CONFIG.POLLING_INTERVAL)
          );
          return poll();
        }
        throw error;
      }
    };

    return poll();
  }
}

export const apiService = new ApiService();


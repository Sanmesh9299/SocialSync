export const API_CONFIG = {
  BASE_URL: "https://owllike-thatcher-unevanescently.ngrok-free.dev",
  TIMEOUT: 30000,
  POLLING_INTERVAL: 5000, // 5 seconds
  MAX_POLLING_ATTEMPTS: 12, // 60 seconds total
  ENDPOINTS: {
    HEALTH: "/health",
    CONNECT_X: "/connect-x",
    GENERATE_CONTENT: "/generate-content",
    GET_DRAFTS: (userId: string) => `/drafts/${userId}`,
    APPROVE: "/approve",
    GET_HISTORY: (userId: string) => `/history/${userId}`,
    GET_ANALYTICS: (userId: string) => `/analytics/${userId}`,
  },
};











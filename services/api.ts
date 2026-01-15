import axios from 'axios';

// Use environment variable or default to localhost
const baseURL = (import.meta as any).env?.VITE_API_URL || "http://localhost:3000/api/v1";

export const api = axios.create({
  baseURL,
  timeout: 300000, // 5 minutes for large file uploads
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('[API] Request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor to normalize errors and unwrap data
api.interceptors.response.use(
  (response) => {
    console.log(`[API] ${response.status} ${response.config.url}`);
    return response;
  },
  (error) => {
    // Log detailed error information
    if (error.response) {
      console.error(`[API] Error ${error.response.status} ${error.config?.url}:`, error.response.data);
    } else if (error.request) {
      console.error('[API] Network error - no response received:', error.message);
    } else {
      console.error('[API] Request setup error:', error.message);
    }
    
    let errorMessage = 'An unexpected error occurred';

    if (error.response) {
      // The request was made and the server responded with a status code
      errorMessage = error.response.data?.message || error.response.statusText;
    } else if (error.request) {
      // The request was made but no response was received
      errorMessage = 'Network Error: No response received from server';
    } else {
      // Something happened in setting up the request that triggered an Error
      errorMessage = error.message;
    }

    // Return the simple error message string for easier UI handling
    return Promise.reject(errorMessage);
  }
);

export default api;
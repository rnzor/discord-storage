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

// Response interceptor to normalize errors and unwrap data
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    let errorMessage = 'An unexpected error occurred';

    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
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
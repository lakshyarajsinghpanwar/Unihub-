// Central API configuration
// Set VITE_API_URL in your .env file (or Vercel env vars) to point to your backend
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';

export default API_BASE_URL;

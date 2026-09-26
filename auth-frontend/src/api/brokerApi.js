import axios from 'axios';
import { getAccessToken } from './axiosInstance';

const brokerApi = axios.create({
  baseURL: import.meta.env.VITE_BROKER_API_BASE_URL || 'http://localhost:8082',
  withCredentials: true,
});

// Attach the main authentication token
brokerApi.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Catch session expirations and notify the UI
brokerApi.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    // FIXED: backend returns error under "error" field
    const errorCode = error.response?.data?.error;

    if (
      (status === 403 || status === 401) &&
      (errorCode === 'SESSION_EXPIRED' || errorCode === 'AUTHENTICATION_FAILED')
    ) {
      // Extract broker name from request meta or response
      const brokerName =
        error.config?.meta?.brokerName || error.response?.data?.brokerName;

      if (!brokerName) {
        console.error(
          'CRITICAL: Broker session expired, but brokerName is missing. Cannot auto-trigger auth.'
        );
        return Promise.reject(error);
      }

      window.dispatchEvent(
        new CustomEvent('broker:session-expired', {
          detail: { brokerName: brokerName.toUpperCase() },
        })
      );
    }

    return Promise.reject(error);
  }
);

export const getBrokerCredentials = (brokerName) => {
  return brokerApi.get(`/api/broker/credentials/${brokerName}`);
};


export const saveBrokerCredentials = (data) => {
  return brokerApi.post('/api/broker/credentials/saveCredentials', data);
};

export const getBrokerRedirectUrl = (brokerName) => {
  return brokerApi.get(`/api/broker/credentials/redirectUrl/${brokerName}`);
};

// Default export must remain for the Dashboard API calls
export default brokerApi;
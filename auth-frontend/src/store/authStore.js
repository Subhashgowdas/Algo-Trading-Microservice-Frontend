import { create } from 'zustand';
import apiClient, { setAccessToken } from '../api/axiosInstance';

const useAuthStore = create((set, get) => ({
  user: null,
  isAuthenticated: false,

  // ---- Session restoration (called once on app mount) ----
  initSession: async () => {
    try {
      const { data } = await apiClient.post('/api/auth/refresh');
      setAccessToken(data.accessToken);
      const userRes = await apiClient.get('/api/users/me');
      set({ user: userRes.data, isAuthenticated: true });
    } catch {
      // No valid session – remain logged out
      setAccessToken('');
      set({ user: null, isAuthenticated: false });
    }
  },

  // ---- Login ----
  login: async (email, password) => {
    const { data } = await apiClient.post('/api/auth/login', { email, password });
    setAccessToken(data.accessToken);
    set({ isAuthenticated: true });
  },

  // ---- Fetch user profile (used after login or when needed) ----
  fetchUser: async () => {
    const userRes = await apiClient.get('/api/users/me');
    set({ user: userRes.data });
  },

  // ---- Clear all auth state (helper) ----
  clearAuth: () => {
    setAccessToken('');
    set({ user: null, isAuthenticated: false });
  },

  // ---- Logout (single device) ----
  logout: async () => {
    if (get().isAuthenticated) {
      try {
        await apiClient.post('/api/auth/logout');
      } catch (_) { /* ignore network errors */ }
    }
    get().clearAuth();
  },

  // ---- Logout all devices ----
  logoutAll: async () => {
    if (get().isAuthenticated) {
      try {
        await apiClient.post('/api/auth/logout-all');
      } catch (_) { /* ignore network errors */ }
    }
    get().clearAuth();
  },

  // ---- Registration OTP sender ----
  initiateRegistration: async (email) => {
    const { data } = await apiClient.post('/api/auth/register/initiate', { email });
    return data; // { message, otpExpiryTimestamp, resendCooldownSeconds }
  },

  // ---- Complete registration ----
  completeRegistration: async (email, otp, password) => {
    await apiClient.post('/api/auth/register/complete', { email, otp, password });
  },
}));

// If the Axios interceptor forces a logout, we just clear the auth state
window.addEventListener('auth:logout', () => {
  useAuthStore.getState().clearAuth();
});

export default useAuthStore;
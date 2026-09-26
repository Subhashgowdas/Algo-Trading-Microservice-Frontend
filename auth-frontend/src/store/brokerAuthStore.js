import { create } from 'zustand';

const useBrokerAuthStore = create((set) => ({
  brokerAuthStatus: {},
  isReauthPopupOpen: false,
  
  // Holds the broker name securely in memory while the popup is open
  authorizingBroker: null, 
  setAuthorizingBroker: (brokerName) => set({ authorizingBroker: brokerName }),

  authFailureReason: null,
  setAuthFailureReason: (reason) => set({ authFailureReason: reason }),
  clearAuthFailureReason: () => set({ authFailureReason: null }),

  setBrokerNeedsAuth: (brokerName) =>
    set((state) => {
      if (!brokerName) return state;
      return {
        brokerAuthStatus: {
          ...state.brokerAuthStatus,
          [brokerName.toUpperCase()]: 'needsAuth',
        },
      };
    }),

  setBrokerConnected: (brokerName) =>
    set((state) => {
      if (!brokerName) return state;
      return {
        brokerAuthStatus: {
          ...state.brokerAuthStatus,
          [brokerName.toUpperCase()]: 'connected',
        },
      };
    }),

  setReauthPopupOpen: (open) => set({ isReauthPopupOpen: open }),
}));

export default useBrokerAuthStore;
import type { QueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import {
  clearDocumentCache,
  refreshAccessTokenSingleFlight,
  setSessionExpiredListener,
} from '../../api/client';
import { shopkeeperApi } from '../../api/shopkeeper-api';
import { tokenStore } from '../../api/token-store';

export interface AuthState {
  isAuthenticated: boolean;
  isInitializing: boolean;
  sessionExpiredNotice: boolean;
  prefilledPhone: string;
  justRegisteredBanner: boolean;
  initialize: () => Promise<void>;
  setAuthenticated: (value: boolean) => void;
  markSessionExpired: () => void;
  clearNotices: () => void;
  setRegisteredSuccess: (phone: string) => void;
  logout: (queryClient: QueryClient) => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  isInitializing: true,
  sessionExpiredNotice: false,
  prefilledPhone: '',
  justRegisteredBanner: false,

  initialize: async () => {
    setSessionExpiredListener(() => {
      set({ isAuthenticated: false, sessionExpiredNotice: true });
    });

    const access = await tokenStore.getAccessToken();
    const refresh = await tokenStore.getRefreshToken();

    if (access) {
      set({ isAuthenticated: true, isInitializing: false });
      return;
    }

    if (refresh) {
      const nextAccess = await refreshAccessTokenSingleFlight();
      set({
        isAuthenticated: Boolean(nextAccess),
        isInitializing: false,
        sessionExpiredNotice: !nextAccess,
      });
      return;
    }

    set({ isAuthenticated: false, isInitializing: false });
  },

  setAuthenticated: (value) => set({ isAuthenticated: value, sessionExpiredNotice: false }),

  markSessionExpired: () => set({ isAuthenticated: false, sessionExpiredNotice: true }),

  clearNotices: () => set({ sessionExpiredNotice: false, justRegisteredBanner: false }),

  setRegisteredSuccess: (phone) =>
    set({ prefilledPhone: phone, justRegisteredBanner: true, sessionExpiredNotice: false }),

  logout: async (queryClient) => {
    const refreshToken = await tokenStore.getRefreshToken();
    try {
      if (refreshToken) {
        await shopkeeperApi.logout({ refreshToken });
      }
    } catch {
      // Proceed with local cleanup even if server logout fails
    } finally {
      await tokenStore.clear();
      await clearDocumentCache();
      queryClient.clear();
      set({
        isAuthenticated: false,
        sessionExpiredNotice: false,
        justRegisteredBanner: false,
      });
    }
  },
}));

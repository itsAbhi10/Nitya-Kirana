import { create } from 'zustand';
import { registerTokenBridge } from '@/core/http/apiClient';
import { secureStorage } from '@/core/storage/secureStorage';
import { authApi } from '@/features/auth/api/authApi';
import { Customer, LoginResponse } from '@/features/auth/types';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

interface AuthState {
  status: AuthStatus;
  customer: Customer | null;
  accessToken: string | null;
  authNotice: string | null;
  bootstrapSession: () => Promise<void>;
  setSession: (payload: LoginResponse) => Promise<void>;
  updateTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  clearSession: (notice?: string) => Promise<void>;
  setAuthNotice: (notice: string | null) => void;
}

let onSessionClearedCallback: (() => void) | null = null;

export function registerOnSessionCleared(callback: () => void): void {
  onSessionClearedCallback = callback;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'initializing',
  customer: null,
  accessToken: null,
  authNotice: null,

  bootstrapSession: async () => {
    set({ status: 'initializing' });
    try {
      const { accessToken, refreshToken } = await secureStorage.getTokens();

      if (!accessToken && !refreshToken) {
        set({ status: 'unauthenticated', customer: null, accessToken: null });
        return;
      }

      if (accessToken) {
        set({ accessToken });
      }

      const customer = await authApi.getMe();
      set({ status: 'authenticated', customer });
    } catch {
      await secureStorage.clearTokens();
      set({
        status: 'unauthenticated',
        customer: null,
        accessToken: null,
      });
    }
  },

  setSession: async (payload: LoginResponse) => {
    await secureStorage.setTokens(payload.accessToken, payload.refreshToken);
    set({
      status: 'authenticated',
      customer: payload.customer,
      accessToken: payload.accessToken,
      authNotice: null,
    });
  },

  updateTokens: async (accessToken: string, refreshToken: string) => {
    await secureStorage.setTokens(accessToken, refreshToken);
    set({ accessToken });
  },

  clearSession: async (notice?: string) => {
    await secureStorage.clearTokens();
    set({
      status: 'unauthenticated',
      customer: null,
      accessToken: null,
      authNotice: notice ?? null,
    });
    onSessionClearedCallback?.();
  },

  setAuthNotice: (notice: string | null) => {
    set({ authNotice: notice });
  },
}));

registerTokenBridge({
  getAccessToken: () => useAuthStore.getState().accessToken,
  setTokens: async (accessToken, refreshToken) => {
    await useAuthStore.getState().updateTokens(accessToken, refreshToken);
  },
  onSessionExpired: async () => {
    const currentStatus = useAuthStore.getState().status;
    if (currentStatus !== 'unauthenticated') {
      await useAuthStore.getState().clearSession('Session expired. Please log in again.');
    } else {
      await secureStorage.clearTokens();
    }
  },
});

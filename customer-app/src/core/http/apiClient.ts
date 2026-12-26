import axios, { AxiosError, create, InternalAxiosRequestConfig } from 'axios';
import { env } from '@/core/config/env';
import { secureStorage } from '@/core/storage/secureStorage';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface RefreshResponse {
  data: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
  };
}

interface TokenBridge {
  getAccessToken: () => string | null;
  setTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  onSessionExpired: () => Promise<void>;
}

let tokenBridge: TokenBridge | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function registerTokenBridge(bridge: TokenBridge): void {
  tokenBridge = bridge;
}

export const apiClient = create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

const AUTH_ENDPOINTS_WITHOUT_REFRESH = [
  '/customer/auth/login',
  '/customer/auth/register',
  '/customer/auth/refresh',
];

function shouldSkipRefresh(url?: string): boolean {
  if (!url) return false;
  return AUTH_ENDPOINTS_WITHOUT_REFRESH.some((path) => url.includes(path));
}

async function performSingleFlightRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const storedRefreshToken = await secureStorage.getRefreshToken();
      if (!storedRefreshToken) {
        await tokenBridge?.onSessionExpired();
        return null;
      }

      const response = await axios.post<RefreshResponse>(
        `${env.apiBaseUrl}/customer/auth/refresh`,
        { refreshToken: storedRefreshToken },
        {
          timeout: 15000,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
        },
      );

      const { accessToken, refreshToken } = response.data.data;
      if (tokenBridge) {
        await tokenBridge.setTokens(accessToken, refreshToken);
      } else {
        await secureStorage.setTokens(accessToken, refreshToken);
      }

      return accessToken;
    } catch {
      await tokenBridge?.onSessionExpired();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

apiClient.interceptors.request.use((config) => {
  const token = tokenBridge?.getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !shouldSkipRefresh(originalRequest.url)
    ) {
      originalRequest._retry = true;
      const newAccessToken = await performSingleFlightRefresh();

      if (newAccessToken) {
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      }
    }

    return Promise.reject(error);
  },
);

import { API_BASE_URL } from '../lib/constants';
import { ApiError, parseApiError } from './error';
import type { components } from './schema';
import { tokenStore } from './token-store';

export type ApiSchemas = components['schemas'];

type SessionExpiredListener = () => void;
let sessionExpiredListener: SessionExpiredListener | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

export function setSessionExpiredListener(listener: SessionExpiredListener | null): void {
  sessionExpiredListener = listener;
}

function buildUrl(path: string, query?: Record<string, string | number | undefined>): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = API_BASE_URL.replace(/\/+$/, '');
  const url = new URL(`${base}${normalizedPath}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  inFlightRefresh = (async () => {
    try {
      const response = await fetch(buildUrl('/admin/auth/refresh'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        tokenStore.clear();
        sessionExpiredListener?.();
        return null;
      }

      const json = (await response.json()) as {
        data: {
          accessToken: string;
          refreshToken: string;
          admin?: { phone?: string };
        };
      };

      tokenStore.setAccessToken(json.data.accessToken);
      tokenStore.setRefreshToken(json.data.refreshToken);
      if (json.data.admin?.phone) {
        tokenStore.setAdminPhone(json.data.admin.phone);
      }

      return json.data.accessToken;
    } catch {
      return null;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, skipAuthRefresh = false } = options;
  const url = buildUrl(path, query);

  const execute = async (token: string | null): Promise<Response> => {
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (body !== undefined && !isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      return await fetch(url, {
        method,
        headers,
        body:
          body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
      });
    } catch {
      throw new ApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network request failed',
      });
    }
  };

  let response = await execute(tokenStore.getAccessToken());

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshedToken = await refreshAccessTokenSingleFlight();
    if (refreshedToken) {
      response = await execute(refreshedToken);
    } else {
      tokenStore.clear();
      sessionExpiredListener?.();
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsedBody: unknown = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    parsedBody = await response.json().catch(() => null);
  }

  if (!response.ok) {
    throw parseApiError(response.status, parsedBody);
  }

  if (typeof parsedBody === 'object' && parsedBody !== null && 'data' in parsedBody) {
    return (parsedBody as { data: T }).data;
  }

  return parsedBody as T;
}

export async function apiFetchBlob(
  path: string,
): Promise<{ blob: Blob; contentType: string; filename?: string }> {
  const url = buildUrl(path);

  const execute = async (token: string | null): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    try {
      return await fetch(url, { method: 'GET', headers });
    } catch {
      throw new ApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network request failed',
      });
    }
  };

  let response = await execute(tokenStore.getAccessToken());

  if (response.status === 401) {
    const refreshedToken = await refreshAccessTokenSingleFlight();
    if (refreshedToken) {
      response = await execute(refreshedToken);
    } else {
      tokenStore.clear();
      sessionExpiredListener?.();
    }
  }

  if (!response.ok) {
    const contentType = response.headers.get('content-type') || '';
    const errorBody = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : null;
    throw parseApiError(response.status, errorBody);
  }

  const blob = await response.blob();
  const contentType =
    response.headers.get('content-type') || blob.type || 'application/octet-stream';
  const disposition = response.headers.get('content-disposition') || '';
  const match = /filename="([^"]+)"/.exec(disposition);

  return {
    blob,
    contentType,
    filename: match?.[1],
  };
}

import * as FileSystem from 'expo-file-system/legacy';
import { ApiError, parseApiError } from './error';
import type { components } from './schema';
import { tokenStore } from './token-store';

export type ApiSchemas = components['schemas'];

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000/api/v1';

const DOC_CACHE_DIR = `${FileSystem.cacheDirectory ?? ''}nk_docs/`;

type SessionExpiredListener = () => void;
let sessionExpiredListener: SessionExpiredListener | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

export function setSessionExpiredListener(listener: SessionExpiredListener | null): void {
  sessionExpiredListener = listener;
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL.replace(/\/+$/, '')}${normalizedPath}`;
}

export function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const refreshToken = await tokenStore.getRefreshToken();
      if (!refreshToken) {
        return null;
      }

      const response = await fetch(buildUrl('/shopkeeper/auth/refresh'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        await tokenStore.clear();
        sessionExpiredListener?.();
        return null;
      }

      const json = (await response.json()) as {
        data: { accessToken: string; refreshToken: string };
      };

      await tokenStore.setTokens(json.data.accessToken, json.data.refreshToken);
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
  skipAuthRefresh?: boolean;
}

function uploadFormDataWithXhr(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: FormData,
): Promise<Response> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value);
    }
    xhr.onload = () => {
      const responseHeaders = new Headers();
      const rawHeaders = xhr.getAllResponseHeaders();
      if (rawHeaders) {
        for (const line of rawHeaders.trim().split(/[\r\n]+/)) {
          const idx = line.indexOf(':');
          if (idx > 0) {
            responseHeaders.append(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
          }
        }
      }
      const responseBody = xhr.status === 204 || xhr.status === 304 ? null : xhr.responseText;
      resolve(
        new Response(responseBody, {
          status: xhr.status,
          headers: responseHeaders,
        }),
      );
    };
    xhr.onerror = () => reject(new TypeError('Network request failed'));
    xhr.ontimeout = () => reject(new TypeError('Network request timed out'));
    xhr.send(body as unknown as XMLHttpRequestBodyInit);
  });
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, skipAuthRefresh = false } = options;
  const url = buildUrl(path);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const execute = async (token: string | null): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (body !== undefined && !isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    try {
      if (isFormData && typeof XMLHttpRequest !== 'undefined') {
        return await uploadFormDataWithXhr(url, method, headers, body as FormData);
      }
      return await fetch(url, {
        method,
        headers,
        body:
          body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
      });
    } catch (err) {
      throw new ApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network request failed',
        details: err instanceof Error ? [err.message] : undefined,
      });
    }
  };

  let response = await execute(await tokenStore.getAccessToken());

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await refreshAccessTokenSingleFlight();
    if (refreshed) {
      response = await execute(refreshed);
    } else {
      await tokenStore.clear();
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

export async function downloadDocumentToCache(
  path: string,
  filename: string,
): Promise<{ uri: string; mimeType: string }> {
  await FileSystem.makeDirectoryAsync(DOC_CACHE_DIR, { intermediates: true });
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const destUri = `${DOC_CACHE_DIR}${Date.now()}_${safeName}`;
  const url = buildUrl(path);

  let token = await tokenStore.getAccessToken();
  let result = await FileSystem.downloadAsync(url, destUri, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (result.status === 401) {
    const refreshed = await refreshAccessTokenSingleFlight();
    if (refreshed) {
      token = refreshed;
      result = await FileSystem.downloadAsync(url, destUri, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } else {
      await tokenStore.clear();
      sessionExpiredListener?.();
    }
  }

  if (result.status < 200 || result.status >= 300) {
    throw new ApiError({
      status: result.status,
      code: `HTTP_${result.status}`,
      message: 'Failed to download document',
    });
  }

  const mimeType =
    result.headers['Content-Type'] ||
    result.headers['content-type'] ||
    (safeName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

  return { uri: result.uri, mimeType };
}

export async function clearDocumentCache(): Promise<void> {
  try {
    await FileSystem.deleteAsync(DOC_CACHE_DIR, { idempotent: true });
  } catch {
    // Ignore cache cleanup errors
  }
}

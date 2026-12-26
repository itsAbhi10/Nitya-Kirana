import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, setSessionExpiredListener } from './client';
import { tokenStore } from './token-store';

describe('API client single-flight refresh', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    tokenStore.clear();
    setSessionExpiredListener(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('deduplicates parallel 401 responses into a single refresh call and retries both requests', async () => {
    tokenStore.setAccessToken('expired-token');
    tokenStore.setRefreshToken('valid-refresh');

    let refreshCallCount = 0;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/admin/auth/refresh')) {
        refreshCallCount += 1;
        return new Response(
          JSON.stringify({
            data: {
              accessToken: 'fresh-token',
              refreshToken: 'fresh-refresh',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      const authHeader = (init?.headers as Record<string, string>)?.Authorization;
      if (authHeader === 'Bearer expired-token') {
        return new Response(
          JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const [res1, res2] = await Promise.all([
      apiRequest<{ ok: boolean }>('/admin/dashboard/summary'),
      apiRequest<{ ok: boolean }>('/admin/customers'),
    ]);

    expect(res1).toEqual({ ok: true });
    expect(res2).toEqual({ ok: true });
    expect(refreshCallCount).toBe(1);
    expect(tokenStore.getAccessToken()).toBe('fresh-token');
    expect(tokenStore.getRefreshToken()).toBe('fresh-refresh');
  });

  it('clears tokens and triggers sessionExpiredListener when refresh fails', async () => {
    tokenStore.setAccessToken('expired-token');
    tokenStore.setRefreshToken('revoked-refresh');
    const onExpired = vi.fn();
    setSessionExpiredListener(onExpired);

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/admin/auth/refresh')) {
        return new Response(
          JSON.stringify({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'Revoked' } }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    await expect(apiRequest('/admin/dashboard/summary')).rejects.toThrow();
    expect(onExpired).toHaveBeenCalled();
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(tokenStore.getRefreshToken()).toBeNull();
  });
});

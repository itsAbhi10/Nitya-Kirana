import { apiRequest, setSessionExpiredListener } from './client';
import { tokenStore } from './token-store';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  makeDirectoryAsync: jest.fn(),
  downloadAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

describe('Shop App API client single-flight refresh', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(async () => {
    await tokenStore.clear();
    setSessionExpiredListener(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('runs one refresh request for parallel 401 responses and retries both calls', async () => {
    let currentAccess = 'expired-access';
    let currentRefresh = 'valid-refresh';

    jest.spyOn(tokenStore, 'getAccessToken').mockImplementation(async () => currentAccess);
    jest.spyOn(tokenStore, 'getRefreshToken').mockImplementation(async () => currentRefresh);
    jest.spyOn(tokenStore, 'setTokens').mockImplementation(async (a, r) => {
      currentAccess = a;
      currentRefresh = r;
    });

    let refreshCount = 0;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/shopkeeper/auth/refresh')) {
        refreshCount += 1;
        return new Response(
          JSON.stringify({
            data: { accessToken: 'fresh-access', refreshToken: 'fresh-refresh' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      const auth = (init?.headers as Record<string, string>)?.Authorization;
      if (auth === 'Bearer expired-access') {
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

    const [r1, r2] = await Promise.all([
      apiRequest<{ ok: boolean }>('/shopkeeper/shop/me'),
      apiRequest<{ ok: boolean }>('/shopkeeper/shop/me'),
    ]);

    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
    expect(refreshCount).toBe(1);
    expect(currentAccess).toBe('fresh-access');
  });
});

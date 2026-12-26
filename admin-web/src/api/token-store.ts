const REFRESH_TOKEN_KEY = 'nk_admin_refresh_token';
const ADMIN_PHONE_KEY = 'nk_admin_masked_phone';

let inMemoryAccessToken: string | null = null;

export const tokenStore = {
  getAccessToken(): string | null {
    return inMemoryAccessToken;
  },

  setAccessToken(token: string | null): void {
    inMemoryAccessToken = token;
  },

  getRefreshToken(): string | null {
    try {
      return sessionStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  setRefreshToken(token: string | null): void {
    try {
      if (token) {
        sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
      } else {
        sessionStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
  },

  getAdminPhone(): string | null {
    try {
      return sessionStorage.getItem(ADMIN_PHONE_KEY);
    } catch {
      return null;
    }
  },

  setAdminPhone(phone: string | null): void {
    try {
      if (phone) {
        sessionStorage.setItem(ADMIN_PHONE_KEY, phone);
      } else {
        sessionStorage.removeItem(ADMIN_PHONE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  },

  clear(): void {
    inMemoryAccessToken = null;
    this.setRefreshToken(null);
    this.setAdminPhone(null);
  },
};

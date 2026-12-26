import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { adminApi } from '../../api/admin-api';
import { refreshAccessTokenSingleFlight, setSessionExpiredListener } from '../../api/client';
import { tokenStore } from '../../api/token-store';
import { AuthContext } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    Boolean(tokenStore.getAccessToken()),
  );
  const [isInitializing, setIsInitializing] = useState<boolean>(() =>
    Boolean(!tokenStore.getAccessToken() && tokenStore.getRefreshToken()),
  );
  const [adminPhone, setAdminPhone] = useState<string | null>(() => tokenStore.getAdminPhone());
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  useEffect(() => {
    setSessionExpiredListener(() => {
      setIsAuthenticated(false);
      setAdminPhone(null);
      setSessionExpiredNotice(true);
    });
    return () => setSessionExpiredListener(null);
  }, []);

  useEffect(() => {
    if (!tokenStore.getAccessToken() && tokenStore.getRefreshToken()) {
      void refreshAccessTokenSingleFlight().then((token) => {
        if (token) {
          setIsAuthenticated(true);
          setAdminPhone(tokenStore.getAdminPhone());
        } else {
          setIsAuthenticated(false);
          setAdminPhone(null);
          setSessionExpiredNotice(true);
        }
        setIsInitializing(false);
      });
    }
  }, []);

  const login = useCallback(async (phone: string, password: string) => {
    const session = await adminApi.login({ phone, password });
    tokenStore.setAccessToken(session.accessToken);
    tokenStore.setRefreshToken(session.refreshToken);
    tokenStore.setAdminPhone(session.admin.phone);
    setAdminPhone(session.admin.phone);
    setIsAuthenticated(true);
    setSessionExpiredNotice(false);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStore.getRefreshToken();
    try {
      if (refreshToken && tokenStore.getAccessToken()) {
        await adminApi.logout({ refreshToken });
      }
    } catch {
      // Clear local session regardless of logout API response
    } finally {
      tokenStore.clear();
      setIsAuthenticated(false);
      setAdminPhone(null);
      setSessionExpiredNotice(false);
    }
  }, []);

  const clearSessionExpiredNotice = useCallback(() => {
    setSessionExpiredNotice(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isInitializing,
        adminPhone,
        sessionExpiredNotice,
        clearSessionExpiredNotice,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

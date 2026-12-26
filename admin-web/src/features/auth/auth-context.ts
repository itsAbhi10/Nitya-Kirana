import { createContext } from 'react';

export interface AuthContextValue {
  isAuthenticated: boolean;
  isInitializing: boolean;
  adminPhone: string | null;
  sessionExpiredNotice: boolean;
  clearSessionExpiredNotice: () => void;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

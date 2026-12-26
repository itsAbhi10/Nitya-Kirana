import { MantineProvider } from '@mantine/core';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../features/auth/auth-context';
import { ProtectedRoute } from './ProtectedRoute';

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to /login', () => {
    const authValue: AuthContextValue = {
      isAuthenticated: false,
      isInitializing: false,
      adminPhone: null,
      sessionExpiredNotice: false,
      clearSessionExpiredNotice: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
    };

    render(
      <MantineProvider>
        <AuthContext.Provider value={authValue}>
          <MemoryRouter initialEntries={['/shops?status=APPROVED']}>
            <Routes>
              <Route path="/login" element={<div>Login Screen</div>} />
              <Route
                path="/shops"
                element={
                  <ProtectedRoute>
                    <div>Shops Screen</div>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </MantineProvider>,
    );

    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(screen.queryByText('Shops Screen')).not.toBeInTheDocument();
  });
});

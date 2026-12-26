import { MantineProvider } from '@mantine/core';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/error';
import { AuthContext, type AuthContextValue } from './auth-context';
import { LoginPage } from './LoginPage';

function renderLogin(authOverrides: Partial<AuthContextValue> = {}) {
  const value: AuthContextValue = {
    isAuthenticated: false,
    isInitializing: false,
    adminPhone: null,
    sessionExpiredNotice: false,
    clearSessionExpiredNotice: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    ...authOverrides,
  };

  return render(
    <MantineProvider>
      <AuthContext.Provider value={value}>
        <MemoryRouter>
          <LoginPage />
        </MemoryRouter>
      </AuthContext.Provider>
    </MantineProvider>,
  );
}

describe('LoginPage', () => {
  it('validates Indian phone format before submitting', async () => {
    const loginMock = vi.fn();
    renderLogin({ login: loginMock });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/phone number/i), '1234567890');
    await user.type(screen.getByLabelText(/password/i), 'AdminPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText(/enter a valid 10-digit indian mobile number/i),
    ).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('displays API error message and technical details requestId on failure', async () => {
    const loginMock = vi.fn().mockRejectedValue(
      new ApiError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid phone number or password',
        requestId: 'req-abc-999',
      }),
    );
    renderLogin({ login: loginMock });

    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/phone number/i), '9000000001');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass1');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/invalid phone number or password/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /technical details/i }));
    await waitFor(() => {
      expect(screen.getByText(/req-abc-999/i)).toBeInTheDocument();
    });
  });
});

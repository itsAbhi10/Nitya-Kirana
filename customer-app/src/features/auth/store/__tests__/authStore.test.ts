import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '@/features/auth/store/authStore';

describe('useAuthStore', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({
      status: 'unauthenticated',
      customer: null,
      accessToken: null,
      authNotice: null,
    });
  });

  it('setSession stores tokens in SecureStore and marks user authenticated', async () => {
    await useAuthStore.getState().setSession({
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
      expiresIn: 900,
      customer: {
        id: 'cust-1',
        fullName: 'Aarav Sharma',
        phone: '9876543210',
        email: 'aarav@example.com',
      },
    });

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('nk_customer_access_token', 'access-123');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'nk_customer_refresh_token',
      'refresh-456',
    );

    const state = useAuthStore.getState();
    expect(state.status).toBe('authenticated');
    expect(state.accessToken).toBe('access-123');
    expect(state.customer?.fullName).toBe('Aarav Sharma');
    expect(state.authNotice).toBeNull();
  });

  it('clearSession removes tokens from SecureStore and resets state', async () => {
    await useAuthStore.getState().setSession({
      accessToken: 'access-123',
      refreshToken: 'refresh-456',
      expiresIn: 900,
      customer: {
        id: 'cust-1',
        fullName: 'Aarav Sharma',
        phone: '9876543210',
      },
    });

    await useAuthStore.getState().clearSession('Session expired. Please log in again.');

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('nk_customer_access_token');
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('nk_customer_refresh_token');

    const state = useAuthStore.getState();
    expect(state.status).toBe('unauthenticated');
    expect(state.accessToken).toBeNull();
    expect(state.customer).toBeNull();
    expect(state.authNotice).toBe('Session expired. Please log in again.');
  });
});

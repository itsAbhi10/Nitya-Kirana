import { apiClient } from '@/core/http/apiClient';
import {
  ApiSuccessResponse,
  Customer,
  LoginRequest,
  LoginResponse,
  RefreshResponse,
  RegisterRequest,
  RegisterResponse,
} from '@/features/auth/types';

export const authApi = {
  async register(payload: RegisterRequest): Promise<RegisterResponse> {
    const response = await apiClient.post<ApiSuccessResponse<RegisterResponse>>(
      '/customer/auth/register',
      payload,
    );
    return response.data.data;
  },

  async login(payload: LoginRequest): Promise<LoginResponse> {
    const response = await apiClient.post<ApiSuccessResponse<LoginResponse>>(
      '/customer/auth/login',
      payload,
    );
    return response.data.data;
  },

  async refresh(refreshToken: string): Promise<RefreshResponse> {
    const response = await apiClient.post<ApiSuccessResponse<RefreshResponse>>(
      '/customer/auth/refresh',
      { refreshToken },
    );
    return response.data.data;
  },

  async logout(refreshToken: string): Promise<void> {
    await apiClient.post('/customer/auth/logout', { refreshToken });
  },

  async getMe(): Promise<Customer> {
    const response = await apiClient.get<ApiSuccessResponse<Customer>>('/customer/profile/me');
    return response.data.data;
  },
};

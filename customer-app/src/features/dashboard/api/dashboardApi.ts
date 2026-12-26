import { apiClient } from '@/core/http/apiClient';
import { ApiSuccessResponse } from '@/features/auth/types';
import { DashboardData } from '@/features/dashboard/types';

export const dashboardApi = {
  async getDashboard(): Promise<DashboardData> {
    const response = await apiClient.get<ApiSuccessResponse<DashboardData>>('/customer/dashboard');
    return response.data.data;
  },
};

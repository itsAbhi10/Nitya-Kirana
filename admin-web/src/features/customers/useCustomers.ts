import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api/admin-api';

export function useCustomers(params: { search?: string; page: number; limit: number }) {
  return useQuery({
    queryKey: ['admin', 'customers', params],
    queryFn: () => adminApi.listCustomers(params),
  });
}

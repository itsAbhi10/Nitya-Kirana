import { useQuery } from '@tanstack/react-query';
import { adminApi } from '../../api/admin-api';

export function useDashboardSummary() {
  return useQuery({
    queryKey: ['admin', 'dashboard', 'summary'],
    queryFn: () => adminApi.getDashboardSummary(),
  });
}

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { secureStorage } from '@/core/storage/secureStorage';
import { authApi } from '@/features/auth/api/authApi';
import { useAuthStore } from '@/features/auth/store/authStore';

export function useLogout() {
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((state) => state.clearSession);

  return useMutation({
    mutationFn: async () => {
      const refreshToken = await secureStorage.getRefreshToken();
      if (refreshToken) {
        try {
          await authApi.logout(refreshToken);
        } catch {
          // Proceed with local logout even if the server request fails
        }
      }
      queryClient.clear();
      await clearSession();
    },
    onSuccess: () => {
      router.replace('/(auth)/login');
    },
  });
}

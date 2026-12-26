import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { AppApiError, parseApiError } from '@/core/http/errorMessages';
import { authApi } from '@/features/auth/api/authApi';
import { LoginFormValues } from '@/features/auth/schemas/auth.schema';
import { useAuthStore } from '@/features/auth/store/authStore';

export function useLogin() {
  const setSession = useAuthStore((state) => state.setSession);

  return useMutation<void, AppApiError, LoginFormValues>({
    mutationFn: async (values) => {
      try {
        const result = await authApi.login({
          phone: values.phone.trim(),
          password: values.password,
        });
        await setSession(result);
      } catch (error) {
        throw parseApiError(error);
      }
    },
    onSuccess: () => {
      router.replace('/(app)/dashboard');
    },
  });
}

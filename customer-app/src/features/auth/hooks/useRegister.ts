import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { AppApiError, parseApiError } from '@/core/http/errorMessages';
import { useToastStore } from '@/core/ui';
import { authApi } from '@/features/auth/api/authApi';
import { RegisterFormValues } from '@/features/auth/schemas/auth.schema';
import { useAuthStore } from '@/features/auth/store/authStore';

export function useRegister() {
  const setAuthNotice = useAuthStore((state) => state.setAuthNotice);
  const showToast = useToastStore((state) => state.show);

  return useMutation<string, AppApiError, RegisterFormValues>({
    mutationFn: async (values) => {
      try {
        const trimmedEmail = values.email?.trim();
        await authApi.register({
          fullName: values.fullName.trim(),
          phone: values.phone.trim(),
          password: values.password,
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
        });
        return values.phone.trim();
      } catch (error) {
        throw parseApiError(error);
      }
    },
    onSuccess: (phone) => {
      const message = 'Registered. Please log in.';
      setAuthNotice(message);
      showToast(message, 'success');
      router.replace({
        pathname: '/(auth)/login',
        params: { phone },
      });
    },
  });
}

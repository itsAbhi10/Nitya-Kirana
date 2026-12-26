import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, PasswordInput, Stack, TextInput, Title } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ErrorState } from '../../components/ErrorState';
import { AuthLayout } from '../../layouts/AuthLayout';
import { isValidIndianPhone } from '../../lib/mask';
import { useAuth } from './useAuth';

const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, 'Phone number is required')
    .refine(isValidIndianPhone, 'Enter a valid 10-digit Indian mobile number (starting 6-9)'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { isAuthenticated, login, sessionExpiredNotice, clearSessionExpiredNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitError, setSubmitError] = useState<unknown>(null);

  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: '',
      password: '',
    },
  });

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    clearSessionExpiredNotice();
    try {
      await login(values.phone, values.password);
      navigate(from, { replace: true });
    } catch (err) {
      setSubmitError(err);
    }
  };

  return (
    <AuthLayout>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Stack gap="md">
          <Title order={3}>Admin Sign In</Title>

          {sessionExpiredNotice ? (
            <Alert icon={<IconInfoCircle size={18} />} color="yellow" variant="light">
              Your session has expired. Please log in again.
            </Alert>
          ) : null}

          {submitError ? <ErrorState error={submitError} title="Sign in failed" /> : null}

          <TextInput
            label="Phone number"
            placeholder="9000000001 or +919000000001"
            autoComplete="username"
            required
            {...register('phone')}
            error={errors.phone?.message}
          />

          <PasswordInput
            label="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            required
            {...register('password')}
            error={errors.password?.message}
          />

          <Button type="submit" fullWidth loading={isSubmitting}>
            Sign in
          </Button>
        </Stack>
      </form>
    </AuthLayout>
  );
}

import React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppApiError } from '@/core/http/errorMessages';
import { colors, radius, spacing, typography } from '@/core/theme';
import { Button, Screen, TextInput } from '@/core/ui';
import { useRegister } from '@/features/auth/hooks/useRegister';
import { RegisterFormValues, registerSchema } from '@/features/auth/schemas/auth.schema';

const REGISTER_FIELDS: (keyof RegisterFormValues)[] = [
  'fullName',
  'phone',
  'password',
  'confirmPassword',
  'email',
];

function isRegisterField(field: string): field is keyof RegisterFormValues {
  return REGISTER_FIELDS.includes(field as keyof RegisterFormValues);
}

export function RegisterForm() {
  const registerMutation = useRegister();

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      password: '',
      confirmPassword: '',
      email: '',
    },
  });

  const applyServerErrors = (error: AppApiError) => {
    if (error.code === 'PHONE_ALREADY_REGISTERED') {
      setError('phone', { type: 'server', message: error.message });
      return;
    }

    if (error.details) {
      if (Array.isArray(error.details)) {
        error.details.forEach((detail) => {
          if (detail.field && isRegisterField(detail.field) && detail.message) {
            setError(detail.field, { type: 'server', message: detail.message });
          }
        });
        return;
      }

      Object.entries(error.details).forEach(([field, message]) => {
        if (isRegisterField(field) && typeof message === 'string') {
          setError(field, { type: 'server', message });
        }
      });
    }
  };

  const onSubmit = (values: RegisterFormValues) => {
    registerMutation.mutate(values, {
      onError: applyServerErrors,
    });
  };

  const showTopErrorBanner =
    registerMutation.isError && registerMutation.error.code !== 'PHONE_ALREADY_REGISTERED';

  return (
    <Screen>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>
            Sign up to order groceries from your local Nitya-Kirana store
          </Text>
        </View>

        {showTopErrorBanner ? (
          <View accessibilityRole="alert" style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{registerMutation.error.message}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
          <Controller
            control={control}
            name="fullName"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Full Name"
                placeholder="Aarav Sharma"
                autoCapitalize="words"
                autoComplete="name"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.fullName?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="phone"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Mobile Number"
                prefix="+91"
                placeholder="9876543210"
                keyboardType="phone-pad"
                maxLength={10}
                autoComplete="tel"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.phone?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Password"
                placeholder="Minimum 8 characters"
                isPassword
                autoCapitalize="none"
                helperText="8-64 characters, with at least one letter and one number"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Confirm Password"
                placeholder="Re-enter your password"
                isPassword
                autoCapitalize="none"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.confirmPassword?.message}
              />
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <TextInput
                label="Email (Optional)"
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                value={value ?? ''}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.email?.message}
              />
            )}
          />

          <Button
            title="Register"
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
            loading={registerMutation.isPending}
            style={styles.submitButton}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Already registered? </Text>
          <Link href="/(auth)/login" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.linkText}>Log in</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingVertical: spacing.md,
  },
  header: {
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  errorBanner: {
    backgroundColor: colors.errorBackground,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorBannerText: {
    ...typography.caption,
    color: colors.error,
    fontWeight: '600',
  },
  form: {
    width: '100%',
  },
  submitButton: {
    marginTop: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
    marginBottom: spacing.lg,
  },
  footerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  linkText: {
    ...typography.bodyMedium,
    color: colors.primary,
  },
});

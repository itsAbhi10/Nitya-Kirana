import React, { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/core/theme';
import { Button, Screen, TextInput } from '@/core/ui';
import { useLogin } from '@/features/auth/hooks/useLogin';
import { LoginFormValues, loginSchema } from '@/features/auth/schemas/auth.schema';
import { useAuthStore } from '@/features/auth/store/authStore';

export interface LoginFormProps {
  initialPhone?: string;
}

export function LoginForm({ initialPhone }: LoginFormProps) {
  const loginMutation = useLogin();
  const authNotice = useAuthStore((state) => state.authNotice);
  const setAuthNotice = useAuthStore((state) => state.setAuthNotice);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: initialPhone ?? '',
      password: '',
    },
  });

  useEffect(() => {
    if (initialPhone) {
      setValue('phone', initialPhone);
    }
  }, [initialPhone, setValue]);

  const onSubmit = (values: LoginFormValues) => {
    if (authNotice) {
      setAuthNotice(null);
    }
    loginMutation.mutate(values);
  };

  return (
    <Screen>
      <View style={styles.container}>
        <View style={styles.brandBox}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>NK</Text>
          </View>
          <Text style={styles.brandTitle}>Nitya-Kirana</Text>
          <Text style={styles.brandSubtitle}>Fresh groceries from your neighbourhood kirana</Text>
        </View>

        {authNotice ? (
          <View
            accessibilityRole="alert"
            style={[
              styles.noticeBanner,
              authNotice.toLowerCase().includes('expired')
                ? styles.warningBanner
                : styles.successBanner,
            ]}
          >
            <Text
              style={[
                styles.noticeText,
                authNotice.toLowerCase().includes('expired')
                  ? styles.warningText
                  : styles.successText,
              ]}
            >
              {authNotice}
            </Text>
          </View>
        ) : null}

        {loginMutation.isError ? (
          <View accessibilityRole="alert" style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{loginMutation.error.message}</Text>
          </View>
        ) : null}

        <View style={styles.form}>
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
                placeholder="Enter your password"
                isPassword
                autoCapitalize="none"
                autoComplete="password"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
              />
            )}
          />

          <Button
            title="Log in"
            onPress={() => {
              void handleSubmit(onSubmit)();
            }}
            loading={loginMutation.isPending}
            style={styles.submitButton}
          />
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>New here? </Text>
          <Link href="/(auth)/register" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.linkText}>Register</Text>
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
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  logoText: {
    ...typography.h1,
    color: colors.white,
  },
  brandTitle: {
    ...typography.h1,
    color: colors.textPrimary,
  },
  brandSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  noticeBanner: {
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
  },
  successBanner: {
    backgroundColor: colors.successBackground,
    borderColor: colors.success,
  },
  warningBanner: {
    backgroundColor: colors.warningBackground,
    borderColor: colors.warning,
  },
  noticeText: {
    ...typography.caption,
    fontWeight: '600',
  },
  successText: {
    color: colors.primaryDark,
  },
  warningText: {
    color: colors.warning,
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

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { z } from 'zod';
import { shopkeeperApi } from '../../api/shopkeeper-api';
import { tokenStore } from '../../api/token-store';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { ErrorBanner } from '../../components/ErrorBanner';
import { en } from '../../i18n/en';
import { loginSchema, normalizeIndianPhone } from '../../lib/validators';
import { colors, radius, spacing } from '../../theme/tokens';
import { useAuthStore } from './auth.store';

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    prefilledPhone,
    justRegisteredBanner,
    sessionExpiredNotice,
    setAuthenticated,
    clearNotices,
  } = useAuthStore();

  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      phone: prefilledPhone || '',
      password: '',
    },
  });

  useEffect(() => {
    if (prefilledPhone) {
      setValue('phone', prefilledPhone);
    }
  }, [prefilledPhone, setValue]);

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    clearNotices();
    const normalizedPhone = normalizeIndianPhone(values.phone) ?? values.phone.trim();

    try {
      const session = await shopkeeperApi.login({
        phone: normalizedPhone,
        password: values.password,
      });
      await tokenStore.setTokens(session.accessToken, session.refreshToken);
      await queryClient.invalidateQueries({ queryKey: ['shopkeeper', 'shop', 'me'] });
      setAuthenticated(true);
    } catch (err) {
      setSubmitError(err);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{en.auth.loginTitle}</Text>
        <Text style={styles.subtitle}>{en.auth.loginSubtitle}</Text>

        {justRegisteredBanner ? (
          <View style={styles.successBanner}>
            <Text style={styles.successText}>{en.auth.registeredBanner}</Text>
          </View>
        ) : null}

        {sessionExpiredNotice ? (
          <View style={styles.warnBanner}>
            <Text style={styles.warnText}>{en.common.sessionExpired}</Text>
          </View>
        ) : null}

        <ErrorBanner error={submitError} />

        <Controller
          control={control}
          name="phone"
          render={({ field: { value, onChange, onBlur } }) => (
            <AppInput
              label={en.auth.phoneLabel}
              placeholder={en.auth.phonePlaceholder}
              keyboardType="phone-pad"
              autoCapitalize="none"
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
          render={({ field: { value, onChange, onBlur } }) => (
            <AppInput
              label={en.auth.passwordLabel}
              placeholder={en.auth.passwordPlaceholder}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
              rightElement={
                <Pressable onPress={() => setShowPassword((prev) => !prev)}>
                  <Text style={styles.toggleText}>
                    {showPassword ? en.auth.hidePassword : en.auth.showPassword}
                  </Text>
                </Pressable>
              }
            />
          )}
        />

        <AppButton
          title={en.auth.signIn}
          onPress={() => void handleSubmit(onSubmit)()}
          loading={isSubmitting}
          style={styles.submitBtn}
        />

        <View style={styles.footer}>
          <Text style={styles.footerText}>{en.auth.noAccountPrompt} </Text>
          <Pressable onPress={() => router.push('/(auth)/register')}>
            <Text style={styles.linkText}>{en.auth.registerLink}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textMuted,
    marginBottom: spacing.lg,
  },
  successBanner: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  successText: {
    color: colors.primaryDark,
    fontWeight: '600',
    fontSize: 14,
  },
  warnBanner: {
    backgroundColor: colors.warningLight,
    borderColor: colors.warning,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  warnText: {
    color: colors.warning,
    fontWeight: '600',
    fontSize: 14,
  },
  toggleText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  submitBtn: {
    marginTop: spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.lg,
  },
  footerText: {
    color: colors.textMuted,
    fontSize: 15,
  },
  linkText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 15,
  },
});

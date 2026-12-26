import { useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { StatusBadge } from '../../components/StatusBadge';
import { en } from '../../i18n/en';
import { colors, radius, spacing } from '../../theme/tokens';
import { useAuthStore } from '../auth/auth.store';
import { useMyShopQuery } from '../shop/useMyShop';

const SUPPORT_PHONE = process.env.EXPO_PUBLIC_SUPPORT_PHONE || '+919000000000';

export function SuspendedScreen() {
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);
  const { data: shop } = useMyShopQuery();

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      <View style={styles.card}>
        {shop ? <StatusBadge status={shop.status} /> : null}
        <Text style={styles.title}>{en.onboarding.suspendedTitle}</Text>
        <Text style={styles.label}>{en.onboarding.suspendedReasonLabel}</Text>
        <Text style={styles.reason}>{shop?.suspensionReason || '—'}</Text>

        <View style={styles.supportBox}>
          <Text style={styles.supportLabel}>{en.onboarding.supportContactLabel}</Text>
          <Text style={styles.supportPhone}>{SUPPORT_PHONE}</Text>
        </View>
      </View>

      <AppButton
        title={en.common.logout}
        variant="outline"
        onPress={() => void logout(queryClient)}
      />
    </ScrollView>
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
  card: {
    backgroundColor: colors.dangerLight,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
    textTransform: 'uppercase',
  },
  reason: {
    fontSize: 15,
    color: colors.text,
    fontWeight: '500',
  },
  supportBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    padding: spacing.md,
  },
  supportLabel: {
    fontSize: 13,
    color: colors.textMuted,
  },
  supportPhone: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
});

import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { en } from '../i18n/en';
import type { ShopStatus } from '../lib/status-route';
import { colors, radius, spacing } from '../theme/tokens';

const STATUS_STYLE: Record<
  ShopStatus,
  { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  PENDING_DOCUMENTS: { bg: colors.warningLight, fg: colors.warning, icon: 'document-text-outline' },
  PENDING_REVIEW: { bg: colors.infoLight, fg: colors.info, icon: 'time-outline' },
  APPROVED: { bg: colors.primaryLight, fg: colors.primaryDark, icon: 'checkmark-circle-outline' },
  REJECTED: { bg: colors.dangerLight, fg: colors.danger, icon: 'alert-circle-outline' },
  SUSPENDED: { bg: colors.dangerLight, fg: colors.danger, icon: 'ban-outline' },
};

export function StatusBadge({ status }: { status: ShopStatus }) {
  const cfg = STATUS_STYLE[status];

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Ionicons name={cfg.icon} size={16} color={cfg.fg} />
      <Text style={[styles.text, { color: cfg.fg }]}>{en.status[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.lg,
    gap: spacing.xs,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
  },
});

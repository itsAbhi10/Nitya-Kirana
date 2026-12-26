import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StatusBadge } from '../../components/StatusBadge';
import { en } from '../../i18n/en';
import type { ShopStatus } from '../../lib/status-route';
import { colors, radius, spacing } from '../../theme/tokens';

interface NotApprovedStateProps {
  status?: ShopStatus;
}

export function NotApprovedState({ status }: NotApprovedStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Ionicons name="time-outline" size={36} color={colors.warning} />
        {status ? <StatusBadge status={status} /> : null}
        <Text style={styles.title}>{en.catalogue.notApprovedTitle}</Text>
        <Text style={styles.body}>{en.catalogue.notApprovedBody}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: 14,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});

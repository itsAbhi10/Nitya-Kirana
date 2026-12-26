import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { en } from '../../i18n/en';
import { colors, radius, spacing } from '../../theme/tokens';
import { useAuthStore } from '../auth/auth.store';
import {
  useDeliverySettingsQuery,
  useUpdateDeliverySettingsMutation,
} from '../orders/useShopkeeperOrders';
import { useMyShopQuery } from './useMyShop';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export function AccountScreen() {
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);
  const { data: shop, isError, error, refetch } = useMyShopQuery();
  const isApproved = shop?.status === 'APPROVED';
  const deliveryQuery = useDeliverySettingsQuery(isApproved);
  const updateDeliveryMutation = useUpdateDeliverySettingsMutation();
  const [deliveryDraft, setDeliveryDraft] = useState<string | null>(null);
  const [deliveryError, setDeliveryError] = useState<unknown>(null);

  const deliveryValue =
    deliveryDraft !== null ? deliveryDraft : (deliveryQuery.data?.deliveryTimeInfo ?? '');

  const handleSaveDelivery = async () => {
    setDeliveryError(null);
    try {
      const trimmed = deliveryValue.trim();
      await updateDeliveryMutation.mutateAsync(trimmed.length > 0 ? trimmed : null);
      setDeliveryDraft(null);
      Alert.alert(en.common.appName, en.orders.deliveryTimeSaved);
    } catch (err) {
      setDeliveryError(err);
    }
  };

  const appVersion = Constants.expoConfig?.version || '1.0.0';

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.container}>
      {isError ? <ErrorBanner error={error} onRetry={() => void refetch()} /> : null}

      {shop ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{en.shop.shopSection}</Text>
            <StatusBadge status={shop.status} />
          </View>
          <DetailRow label={en.register.shopNameLabel} value={shop.name} />
          <DetailRow
            label={en.register.addressLabel}
            value={`${shop.addressLine}, ${shop.city}, ${shop.state} - ${shop.pincode}`}
          />
          <DetailRow label={en.register.shopActLabel} value={shop.shopActLicenceNumber} />
          <DetailRow label={en.register.shopActExpiryLabel} value={shop.shopActExpiryDate || '—'} />
          <DetailRow label={en.register.fssaiLabel} value={shop.fssaiNumber} />
          <DetailRow label={en.register.fssaiExpiryLabel} value={shop.fssaiExpiryDate || '—'} />
          <Text style={styles.lockedNote}>{en.shop.lockedNotice}</Text>
        </View>
      ) : null}

      {isApproved ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{en.orders.deliveryTimeTitle}</Text>
          <ErrorBanner error={deliveryError} />
          <AppInput
            label={en.orders.deliveryTimeTitle}
            placeholder={en.orders.deliveryTimePlaceholder}
            value={deliveryValue}
            onChangeText={setDeliveryDraft}
          />
          <AppButton
            title={en.orders.deliveryTimeSave}
            loading={updateDeliveryMutation.isPending}
            onPress={() => void handleSaveDelivery()}
          />
        </View>
      ) : null}

      <View style={styles.card}>
        <DetailRow label={en.shop.appVersionLabel} value={appVersion} />
      </View>

      <AppButton
        title={en.common.logout}
        variant="danger"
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
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  row: {
    borderTopWidth: 1,
    borderTopColor: colors.background,
    paddingTop: spacing.xs,
  },
  rowLabel: {
    fontSize: 12,
    color: colors.textSubtle,
  },
  rowValue: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.text,
    marginTop: 2,
  },
  lockedNote: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});

import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { ErrorBanner } from '../../components/ErrorBanner';
import { en } from '../../i18n/en';
import { formatPaiseToRupees } from '../../lib/money';
import { colors, radius, spacing } from '../../theme/tokens';
import {
  useAcceptOrderMutation,
  useAdvanceOrderStatusMutation,
  useRejectOrderMutation,
  useShopkeeperOrderDetailQuery,
} from './useShopkeeperOrders';

export function OrderDetailScreen() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const id = orderId ?? '';
  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useShopkeeperOrderDetailQuery(id);

  const acceptMutation = useAcceptOrderMutation();
  const rejectMutation = useRejectOrderMutation();
  const advanceMutation = useAdvanceOrderStatusMutation();

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [actionError, setActionError] = useState<unknown>(null);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError || !order) {
    return (
      <View style={styles.pad}>
        <ErrorBanner error={error} onRetry={() => void refetch()} />
      </View>
    );
  }

  const runAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(err);
    }
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <ErrorBanner error={actionError} />

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.orderNum}>{order.orderNumber}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{order.status}</Text>
          </View>
        </View>
        <Text style={styles.meta}>
          Payment: {order.paymentMethod} ({order.paymentStatus})
        </Text>
        <Text style={styles.meta}>Placed: {new Date(order.placedAt).toLocaleString('en-IN')}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Delivery Address</Text>
        <Text style={styles.meta}>
          {order.deliveryAddressLine}
          {order.deliveryLandmark ? `, ${order.deliveryLandmark}` : ''}
        </Text>
        <Text style={styles.meta}>
          {order.deliveryCity} - {order.deliveryPincode}
        </Text>
        {order.deliveryNote ? <Text style={styles.meta}>Note: {order.deliveryNote}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Items ({order.items.length})</Text>
        {order.items.map((item) => (
          <View key={item.id} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.productName}</Text>
              <Text style={styles.meta}>
                {item.packLabel} × {item.quantity} ({formatPaiseToRupees(item.unitPricePaise)})
              </Text>
            </View>
            <Text style={styles.itemTotal}>{formatPaiseToRupees(item.lineTotalPaise)}</Text>
          </View>
        ))}
        <View style={[styles.row, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalVal}>{formatPaiseToRupees(order.totalPaise)}</Text>
        </View>
      </View>

      {order.status === 'PLACED' ? (
        <View style={styles.actions}>
          <AppButton
            title={en.orders.acceptBtn}
            loading={acceptMutation.isPending}
            onPress={() => void runAction(() => acceptMutation.mutateAsync(order.id))}
          />
          <AppButton
            title={en.orders.rejectBtn}
            variant="danger"
            onPress={() => {
              setRejectReason('');
              setRejectOpen(true);
            }}
          />
        </View>
      ) : null}

      {order.status === 'ACCEPTED' ? (
        <AppButton
          title={en.orders.markPackedBtn}
          loading={advanceMutation.isPending}
          onPress={() =>
            void runAction(() =>
              advanceMutation.mutateAsync({ orderId: order.id, status: 'PACKED' }),
            )
          }
        />
      ) : null}

      {order.status === 'PACKED' ? (
        <AppButton
          title={en.orders.outForDeliveryBtn}
          loading={advanceMutation.isPending}
          onPress={() =>
            void runAction(() =>
              advanceMutation.mutateAsync({ orderId: order.id, status: 'OUT_FOR_DELIVERY' }),
            )
          }
        />
      ) : null}

      {order.status === 'OUT_FOR_DELIVERY' ? (
        <AppButton
          title={en.orders.markDeliveredBtn}
          loading={advanceMutation.isPending}
          onPress={() =>
            void runAction(() =>
              advanceMutation.mutateAsync({ orderId: order.id, status: 'DELIVERED' }),
            )
          }
        />
      ) : null}

      <Modal
        visible={rejectOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{en.orders.rejectModalTitle}</Text>
            <AppInput
              label={en.orders.rejectReasonLabel}
              placeholder={en.orders.rejectReasonPlaceholder}
              value={rejectReason}
              onChangeText={setRejectReason}
            />
            <View style={styles.modalActions}>
              <AppButton
                title={en.common.cancel}
                variant="outline"
                onPress={() => setRejectOpen(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title={en.orders.rejectBtn}
                variant="danger"
                loading={rejectMutation.isPending}
                onPress={() =>
                  void runAction(async () => {
                    await rejectMutation.mutateAsync({
                      orderId: order.id,
                      reason: rejectReason.trim() || undefined,
                    });
                    setRejectOpen(false);
                  })
                }
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  pad: { padding: spacing.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { padding: spacing.md, gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 6,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNum: { fontSize: 16, fontWeight: '700', color: colors.text },
  badge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 4 },
  meta: { fontSize: 13, color: colors.textMuted },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
  },
  itemName: { fontSize: 14, fontWeight: '600', color: colors.text },
  itemTotal: { fontSize: 14, fontWeight: '700', color: colors.text },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
    marginTop: 4,
  },
  totalLabel: { fontSize: 16, fontWeight: '700', color: colors.text },
  totalVal: { fontSize: 16, fontWeight: '700', color: colors.primary },
  actions: { gap: spacing.sm },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
});

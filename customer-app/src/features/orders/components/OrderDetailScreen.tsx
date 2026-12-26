import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { parseApiError } from '@/core/http/errorMessages';
import { formatPaiseToRupees } from '@/core/money';
import { colors, radius, spacing } from '@/core/theme';
import { Button } from '@/core/ui';
import { useCancelOrderMutation, useCustomerOrderDetailQuery } from '../hooks/useCustomerOrders';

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
  } = useCustomerOrderDetailQuery(id);
  const cancelMutation = useCancelOrderMutation();

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError || !order) {
    return (
      <View style={styles.center}>
        <Text style={styles.errText}>
          {error ? parseApiError(error).message : 'Order not found'}
        </Text>
        <Button title="Go Back" variant="outline" onPress={() => router.back()} />
      </View>
    );
  }

  const handleCancel = () => {
    Alert.alert('Cancel Order?', 'Are you sure you want to cancel this order?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: () => {
          void cancelMutation.mutateAsync({
            orderId: order.id,
            reason: 'Cancelled by customer',
          });
        },
      },
    ]);
  };

  const timeline = [
    { label: 'Placed', time: order.placedAt },
    { label: 'Accepted', time: order.acceptedAt },
    { label: 'Packed', time: order.packedAt },
    { label: 'Out for Delivery', time: order.outForDeliveryAt },
    { label: 'Delivered', time: order.deliveredAt },
    { label: 'Rejected', time: order.rejectedAt },
    { label: 'Cancelled', time: order.cancelledAt },
  ].filter((t) => Boolean(t.time));

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          colors={[colors.primary]}
        />
      }
    >
      <Pressable onPress={() => router.back()}>
        <Text style={styles.backText}>← Back</Text>
      </Pressable>

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.orderNum}>{order.orderNumber}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{order.status}</Text>
          </View>
        </View>
        <Text style={styles.shopName}>{order.shopName}</Text>
        <Text style={styles.meta}>
          Payment: {order.paymentMethod} ({order.paymentStatus})
        </Text>
        {order.rejectionReason ? (
          <Text style={styles.errText}>Rejected reason: {order.rejectionReason}</Text>
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Status Timeline</Text>
        {timeline.map((step) => (
          <View key={step.label} style={styles.row}>
            <Text style={styles.timelineLabel}>{step.label}</Text>
            <Text style={styles.meta}>
              {step.time ? new Date(step.time).toLocaleString('en-IN') : ''}
            </Text>
          </View>
        ))}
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

      {order.status === 'PLACED' ? (
        <Button
          title="Cancel Order"
          variant="outline"
          loading={cancelMutation.isPending}
          onPress={handleCancel}
        />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, paddingTop: spacing.xl, gap: spacing.md },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  backText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 6,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNum: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  badge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  shopName: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  timelineLabel: { fontSize: 13, fontWeight: '600', color: colors.textPrimary },
  meta: { fontSize: 13, color: colors.textSecondary },
  errText: { fontSize: 13, color: colors.error, fontWeight: '600' },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  itemName: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  itemTotal: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
    marginTop: 4,
  },
  totalLabel: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  totalVal: { fontSize: 16, fontWeight: '700', color: colors.primary },
});

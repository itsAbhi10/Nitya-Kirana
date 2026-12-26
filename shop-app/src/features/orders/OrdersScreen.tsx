import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { OrderStatus } from '../../api/shopkeeper-orders-api';
import { ErrorBanner } from '../../components/ErrorBanner';
import { en } from '../../i18n/en';
import { formatPaiseToRupees } from '../../lib/money';
import { colors, radius, spacing } from '../../theme/tokens';
import { NotApprovedState } from '../catalogue/NotApprovedState';
import { useMyShopQuery } from '../shop/useMyShop';
import { useShopkeeperOrdersQuery } from './useShopkeeperOrders';

type FilterTab = 'NEW' | 'ACTIVE' | 'COMPLETED' | 'ALL';

const ACTIVE_STATUSES = new Set<OrderStatus>(['ACCEPTED', 'PACKED', 'OUT_FOR_DELIVERY']);
const COMPLETED_STATUSES = new Set<OrderStatus>(['DELIVERED', 'REJECTED', 'CANCELLED']);

export function OrdersScreen() {
  const router = useRouter();
  const { data: shop } = useMyShopQuery();
  const isApproved = shop?.status === 'APPROVED';

  const [tab, setTab] = useState<FilterTab>('NEW');
  const { data, isLoading, isError, error, refetch, isRefetching } =
    useShopkeeperOrdersQuery(isApproved);

  const filtered = useMemo(() => {
    const all = data?.items ?? [];
    if (tab === 'NEW') return all.filter((o) => o.status === 'PLACED');
    if (tab === 'ACTIVE') return all.filter((o) => ACTIVE_STATUSES.has(o.status));
    if (tab === 'COMPLETED') return all.filter((o) => COMPLETED_STATUSES.has(o.status));
    return all;
  }, [data?.items, tab]);

  if (shop && !isApproved) {
    return <NotApprovedState status={shop.status} />;
  }

  return (
    <View style={styles.flex}>
      <View style={styles.filterRow}>
        {(
          [
            { key: 'NEW', label: en.orders.filterNew },
            { key: 'ACTIVE', label: en.orders.filterActive },
            { key: 'COMPLETED', label: en.orders.filterCompleted },
            { key: 'ALL', label: en.orders.filterAll },
          ] as const
        ).map((item) => (
          <Pressable
            key={item.key}
            onPress={() => setTab(item.key)}
            style={[styles.chip, tab === item.key && styles.chipActive]}
          >
            <Text style={[styles.chipText, tab === item.key && styles.chipTextActive]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {isError ? (
        <View style={styles.pad}>
          <ErrorBanner error={error} onRetry={() => void refetch()} />
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
          }
          ListEmptyComponent={<Text style={styles.empty}>{en.orders.empty}</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/(shop)/orders/${item.id}`)}>
              <View style={styles.row}>
                <Text style={styles.orderNum}>{item.orderNumber}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.status}</Text>
                </View>
              </View>
              <Text style={styles.address} numberOfLines={1}>
                {item.deliveryAddressLine}, {item.deliveryPincode}
              </Text>
              <View style={styles.row}>
                <Text style={styles.meta}>
                  {item.itemCount} items · {item.paymentMethod}
                </Text>
                <Text style={styles.total}>{formatPaiseToRupees(item.totalPaise)}</Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  pad: { padding: spacing.md },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  chipTextActive: { color: colors.primary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: spacing.md, gap: spacing.sm },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: spacing.xl, fontSize: 15 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 6,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNum: { fontSize: 15, fontWeight: '700', color: colors.text },
  badge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  address: { fontSize: 13, color: colors.textMuted },
  meta: { fontSize: 12, color: colors.textMuted },
  total: { fontSize: 16, fontWeight: '700', color: colors.primary },
});

import { router } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { parseApiError } from '@/core/http/errorMessages';
import { formatPaiseToRupees } from '@/core/money';
import { colors, radius, spacing } from '@/core/theme';
import { Button } from '@/core/ui';
import { useCustomerOrdersQuery } from '../hooks/useCustomerOrders';

export function OrdersListScreen() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useCustomerOrdersQuery();

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <Text style={styles.title}>My Orders</Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : isError ? (
        <View style={styles.center}>
          <Text style={styles.errText}>{parseApiError(error).message}</Text>
          <Button title="Retry" variant="outline" onPress={() => void refetch()} />
        </View>
      ) : (
        <FlatList
          data={data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={<Text style={styles.empty}>You have not placed any orders yet.</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/(app)/orders/${item.id}`)}>
              <View style={styles.row}>
                <Text style={styles.orderNum}>{item.orderNumber}</Text>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{item.status}</Text>
                </View>
              </View>
              <Text style={styles.shopName}>{item.shopName}</Text>
              <View style={styles.row}>
                <Text style={styles.meta}>
                  {item.itemCount} items · {new Date(item.placedAt).toLocaleDateString('en-IN')}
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
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 4,
  },
  backText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  title: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  errText: { color: colors.error, fontSize: 14 },
  list: { padding: spacing.md, gap: spacing.sm },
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
  orderNum: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  badge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  shopName: { fontSize: 15, fontWeight: '600', color: colors.textSecondary },
  meta: { fontSize: 12, color: colors.textMuted },
  total: { fontSize: 16, fontWeight: '700', color: colors.primary },
});

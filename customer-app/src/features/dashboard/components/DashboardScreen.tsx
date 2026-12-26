import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { parseApiError } from '@/core/http/errorMessages';
import { formatPaiseToRupees, getDiscountPercent } from '@/core/money';
import { secureStorage } from '@/core/storage/secureStorage';
import { colors, radius, spacing, typography } from '@/core/theme';
import { Button, Loader, Screen } from '@/core/ui';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { useAuthStore } from '@/features/auth/store/authStore';
import { ProductMediaImage } from '@/features/browsing/components/ProductMediaImage';
import {
  isValidIndianPincode,
  useCrossShopSearchQuery,
  useDebouncedValue,
  useNearbyShopsQuery,
} from '@/features/browsing/hooks/useBrowsing';
import { EmptyState } from '@/features/dashboard/components/EmptyState';
import { GreetingCard } from '@/features/dashboard/components/GreetingCard';
import { useDashboard } from '@/features/dashboard/hooks/useDashboard';
import { useCartQuery } from '@/features/orders/hooks/useCustomerOrders';

export function DashboardScreen() {
  const customer = useAuthStore((state) => state.customer);
  const logoutMutation = useLogout();
  const { data, isLoading, isRefetching, isError, error, refetch } = useDashboard();

  const [pincodeInput, setPincodeInput] = useState('560038');
  const [activePincode, setActivePincode] = useState('560038');
  const [pincodeError, setPincodeError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebouncedValue(searchQuery, 300);

  useEffect(() => {
    void secureStorage.getSavedPincode().then((saved) => {
      if (saved && isValidIndianPincode(saved)) {
        setPincodeInput(saved);
        setActivePincode(saved);
      }
    });
  }, []);

  const shopsQuery = useNearbyShopsQuery(activePincode);
  const crossSearchQuery = useCrossShopSearchQuery(activePincode, debouncedSearch);
  const { data: cart } = useCartQuery();

  if (isLoading && !data) {
    return <Loader message="Loading your dashboard..." />;
  }

  const greeting = data?.greeting ?? 'Namaste';
  const fullName = data?.customer?.fullName ?? customer?.fullName ?? 'Customer';
  const isSearching = debouncedSearch.trim().length >= 2;

  const handleApplyPincode = () => {
    const trimmed = pincodeInput.trim();
    if (!isValidIndianPincode(trimmed)) {
      setPincodeError('Enter a valid 6-digit Indian pincode (e.g. 560038)');
      return;
    }
    setPincodeError(null);
    setActivePincode(trimmed);
    void secureStorage.setSavedPincode(trimmed);
  };

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={isRefetching || shopsQuery.isRefetching}
          onRefresh={() => {
            void refetch();
            void shopsQuery.refetch();
          }}
          colors={[colors.primary]}
          tintColor={colors.primary}
        />
      }
    >
      <GreetingCard
        greeting={greeting}
        fullName={fullName}
        onLogout={() => logoutMutation.mutate()}
        isLoggingOut={logoutMutation.isPending}
      />

      <View style={styles.quickNavRow}>
        <Button
          title="My Orders"
          variant="outline"
          onPress={() => router.push('/(app)/orders')}
          style={{ flex: 1 }}
        />
        {cart && cart.itemCount > 0 ? (
          <Button
            title={`Cart (${cart.itemCount})`}
            onPress={() => router.push('/(app)/cart')}
            style={{ flex: 1 }}
          />
        ) : null}
      </View>

      {isError ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{parseApiError(error).message}</Text>
          <Button
            title="Retry"
            variant="outline"
            onPress={() => {
              void refetch();
            }}
            style={styles.retryButton}
          />
        </View>
      ) : null}

      <View style={styles.pincodeCard}>
        <Text style={styles.sectionLabel}>Delivery Pincode</Text>
        <View style={styles.pincodeRow}>
          <TextInput
            style={styles.pincodeInput}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="560038"
            placeholderTextColor={colors.textMuted}
            value={pincodeInput}
            onChangeText={(txt) => {
              setPincodeInput(txt);
              if (pincodeError) setPincodeError(null);
            }}
          />
          <Button title="Check" onPress={handleApplyPincode} style={styles.checkBtn} />
        </View>
        {pincodeError ? <Text style={styles.pincodeErr}>{pincodeError}</Text> : null}

        <TextInput
          style={styles.searchInput}
          placeholder={`Search atta, rice, milk in ${activePincode}...`}
          placeholderTextColor={colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {isSearching ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Search Results in {activePincode}</Text>
          {crossSearchQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : crossSearchQuery.isError ? (
            <Text style={styles.errorText}>{parseApiError(crossSearchQuery.error).message}</Text>
          ) : !crossSearchQuery.data || crossSearchQuery.data.items.length === 0 ? (
            <EmptyState
              title="No products found"
              message={`No listed products matching "${debouncedSearch}" in ${activePincode}.`}
            />
          ) : (
            crossSearchQuery.data.items.map((item) => {
              const discount = getDiscountPercent(item.pricePaise, item.mrpPaise);
              return (
                <Pressable
                  key={item.shopItemId}
                  style={styles.resultCard}
                  onPress={() => router.push(`/(app)/shop/${item.shopId}`)}
                >
                  <ProductMediaImage path={item.imageUrls?.thumb} size={56} />
                  <View style={styles.cardMeta}>
                    <Text style={styles.cardTitle}>{item.name}</Text>
                    <Text style={styles.cardSub}>
                      {item.packLabel} · {item.shopName}
                    </Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.price}>{formatPaiseToRupees(item.pricePaise)}</Text>
                      {discount > 0 ? (
                        <>
                          <Text style={styles.mrp}>{formatPaiseToRupees(item.mrpPaise)}</Text>
                          <Text style={styles.discount}>{discount}% OFF</Text>
                        </>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Nearby Shops ({activePincode})</Text>
          {shopsQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : shopsQuery.isError ? (
            <Text style={styles.errorText}>{parseApiError(shopsQuery.error).message}</Text>
          ) : !shopsQuery.data || shopsQuery.data.items.length === 0 ? (
            <EmptyState
              title="No approved shops yet"
              message={`No approved kirana shops found in pincode ${activePincode}.`}
            />
          ) : (
            shopsQuery.data.items.map((shop) => (
              <Pressable
                key={shop.id}
                style={styles.shopCard}
                onPress={() => router.push(`/(app)/shop/${shop.id}`)}
              >
                <Text style={styles.cardTitle}>{shop.name}</Text>
                <Text style={styles.cardSub}>
                  {shop.address} · {shop.pincode}
                </Text>
                {shop.deliveryTimeInfo ? (
                  <Text style={styles.deliveryText}>{shop.deliveryTimeInfo}</Text>
                ) : null}
                <Text style={styles.shopMeta}>
                  {shop.listedItemCount} items available
                  {shop.categoryPreview.length > 0 ? ` · ${shop.categoryPreview.join(', ')}` : ''}
                </Text>
              </Pressable>
            ))
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  errorCard: {
    backgroundColor: colors.errorBackground,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  errorText: {
    ...typography.caption,
    color: colors.error,
    marginBottom: spacing.sm,
  },
  retryButton: {
    minHeight: 42,
  },
  pincodeCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  pincodeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  pincodeInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  checkBtn: {
    minWidth: 90,
    minHeight: 44,
  },
  pincodeErr: {
    fontSize: 12,
    color: colors.error,
  },
  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    color: colors.textPrimary,
  },
  section: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  shopCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 4,
  },
  resultCard: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
  },
  cardMeta: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  cardSub: { fontSize: 13, color: colors.textSecondary },
  deliveryText: { fontSize: 12, fontWeight: '600', color: colors.primaryDark },
  quickNavRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  shopMeta: { fontSize: 13, fontWeight: '600', color: colors.primary, marginTop: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  price: { fontSize: 15, fontWeight: '700', color: colors.primary },
  mrp: { fontSize: 12, color: colors.textMuted, textDecorationLine: 'line-through' },
  discount: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
});

import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppApiError, parseApiError } from '@/core/http/errorMessages';
import { formatPaiseToRupees, getDiscountPercent } from '@/core/money';
import { colors, radius, spacing, typography } from '@/core/theme';
import { Button } from '@/core/ui';
import {
  useAddCartItemMutation,
  useCartQuery,
  useUpdateCartItemMutation,
} from '@/features/orders/hooks/useCustomerOrders';
import type { CustomerShopItem } from '../api/customerBrowsingApi';
import { useDebouncedValue, useShopDetailQuery, useShopItemsQuery } from '../hooks/useBrowsing';
import { ProductMediaImage } from './ProductMediaImage';

function DietDot({ dietType }: { dietType: CustomerShopItem['dietType'] }) {
  if (dietType !== 'VEG' && dietType !== 'NON_VEG') return null;
  const color = dietType === 'VEG' ? colors.success : colors.error;
  return (
    <View style={[styles.dietBox, { borderColor: color }]}>
      <View style={[styles.dietDot, { backgroundColor: color }]} />
    </View>
  );
}

export function ShopBrowseScreen() {
  const { shopId } = useLocalSearchParams<{ shopId: string }>();
  const resolvedShopId = shopId ?? '';

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [detailItem, setDetailItem] = useState<CustomerShopItem | null>(null);

  const shopQuery = useShopDetailQuery(resolvedShopId);
  const itemsQuery = useShopItemsQuery(resolvedShopId, selectedCategoryId, debouncedSearch);
  const { data: cart } = useCartQuery();
  const addCartMutation = useAddCartItemMutation();
  const updateCartMutation = useUpdateCartItemMutation();

  const handleAddItem = async (item: CustomerShopItem) => {
    try {
      await addCartMutation.mutateAsync({ shopItemId: item.shopItemId, quantity: 1 });
    } catch (err) {
      if (err instanceof AppApiError && err.code === 'CART_SHOP_CONFLICT') {
        Alert.alert(
          'Replace Cart?',
          `Replace your current cart with items from ${shopQuery.data?.name ?? 'this shop'}?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Replace',
              onPress: () => {
                void addCartMutation.mutateAsync({
                  shopItemId: item.shopItemId,
                  quantity: 1,
                  replaceCartIfDifferentShop: true,
                });
              },
            },
          ],
        );
      } else {
        Alert.alert('Cart', parseApiError(err).message);
      }
    }
  };

  if (shopQuery.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (shopQuery.isError || !shopQuery.data) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          {shopQuery.error ? parseApiError(shopQuery.error).message : 'Shop not available'}
        </Text>
        <Button title="Go back" variant="outline" onPress={() => router.back()} />
      </View>
    );
  }

  const shop = shopQuery.data;

  return (
    <View style={styles.flex}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <Text style={styles.shopName}>{shop.name}</Text>
        <Text style={styles.shopSub}>
          {shop.address} · {shop.pincode} · {shop.listedItemCount} items
        </Text>
        {shop.deliveryTimeInfo ? (
          <Text style={styles.deliveryBadge}>{shop.deliveryTimeInfo}</Text>
        ) : null}

        <TextInput
          style={styles.searchInput}
          placeholder="Search items in this shop..."
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
          <Pressable
            onPress={() => setSelectedCategoryId(undefined)}
            style={[styles.chip, !selectedCategoryId && styles.chipActive]}
          >
            <Text style={[styles.chipText, !selectedCategoryId && styles.chipTextActive]}>All</Text>
          </Pressable>
          {shop.categories.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => setSelectedCategoryId(cat.id)}
              style={[styles.chip, selectedCategoryId === cat.id && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, selectedCategoryId === cat.id && styles.chipTextActive]}
              >
                {cat.name} ({cat.itemCount})
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {itemsQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={itemsQuery.data?.items ?? []}
          keyExtractor={(item) => item.shopItemId}
          contentContainerStyle={[
            styles.listContent,
            cart && cart.itemCount > 0 ? { paddingBottom: 88 } : undefined,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={itemsQuery.isRefetching}
              onRefresh={() => void itemsQuery.refetch()}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No matching items found in this shop.</Text>
          }
          renderItem={({ item }) => {
            const discount = getDiscountPercent(item.pricePaise, item.mrpPaise);
            const cartLine =
              cart?.shop.id === resolvedShopId
                ? cart.items.find((ci) => ci.shopItemId === item.shopItemId)
                : undefined;

            return (
              <Pressable style={styles.card} onPress={() => setDetailItem(item)}>
                <ProductMediaImage path={item.imageUrls?.thumb} size={64} />
                <View style={styles.cardMeta}>
                  <View style={styles.titleRow}>
                    <DietDot dietType={item.dietType} />
                    <Text style={styles.itemName} numberOfLines={2}>
                      {item.name}
                    </Text>
                  </View>
                  <Text style={styles.itemSub}>
                    {[item.brand, item.packLabel].filter(Boolean).join(' · ')}
                  </Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.price}>{formatPaiseToRupees(item.pricePaise)}</Text>
                    {discount > 0 ? (
                      <>
                        <Text style={styles.mrp}>{formatPaiseToRupees(item.mrpPaise)}</Text>
                        <View style={styles.discountBadge}>
                          <Text style={styles.discountText}>{discount}% OFF</Text>
                        </View>
                      </>
                    ) : null}
                  </View>
                </View>
                {cartLine ? (
                  <View style={styles.stepper}>
                    <Pressable
                      style={styles.stepBtn}
                      onPress={() =>
                        void updateCartMutation.mutateAsync({
                          cartItemId: cartLine.cartItemId,
                          quantity: cartLine.quantity - 1,
                        })
                      }
                    >
                      <Text style={styles.stepText}>−</Text>
                    </Pressable>
                    <Text style={styles.qtyText}>{cartLine.quantity}</Text>
                    <Pressable
                      style={styles.stepBtn}
                      onPress={() =>
                        void updateCartMutation.mutateAsync({
                          cartItemId: cartLine.cartItemId,
                          quantity: cartLine.quantity + 1,
                        })
                      }
                    >
                      <Text style={styles.stepText}>+</Text>
                    </Pressable>
                  </View>
                ) : (
                  <Pressable style={styles.addBtn} onPress={() => void handleAddItem(item)}>
                    <Text style={styles.addBtnText}>Add</Text>
                  </Pressable>
                )}
              </Pressable>
            );
          }}
        />
      )}

      {cart && cart.itemCount > 0 ? (
        <Pressable style={styles.stickyCartBar} onPress={() => router.push('/(app)/cart')}>
          <Text style={styles.stickyCartText}>
            {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} ·{' '}
            {formatPaiseToRupees(cart.subtotalPaise)}
          </Text>
          <Text style={styles.stickyCartAction}>View Cart →</Text>
        </Pressable>
      ) : null}

      <Modal
        visible={Boolean(detailItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {detailItem ? (
              <>
                <View style={styles.detailImageWrap}>
                  <ProductMediaImage path={detailItem.imageUrls?.medium} size={180} />
                </View>
                <View style={styles.titleRow}>
                  <DietDot dietType={detailItem.dietType} />
                  <Text style={styles.detailTitle}>{detailItem.name}</Text>
                </View>
                <Text style={styles.detailSub}>
                  {[detailItem.brand, detailItem.packLabel, detailItem.categoryName]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                <View style={styles.priceRow}>
                  <Text style={styles.detailPrice}>
                    {formatPaiseToRupees(detailItem.pricePaise)}
                  </Text>
                  {detailItem.pricePaise < detailItem.mrpPaise ? (
                    <Text style={styles.mrp}>{formatPaiseToRupees(detailItem.mrpPaise)}</Text>
                  ) : null}
                </View>
                <Button title="Close" variant="outline" onPress={() => setDetailItem(null)} />
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  errorText: { ...typography.body, color: colors.error, marginBottom: spacing.md },
  header: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs,
  },
  backBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  backText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  shopName: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  shopSub: { fontSize: 13, color: colors.textSecondary },
  deliveryBadge: { fontSize: 13, fontWeight: '600', color: colors.primary },
  addBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  addBtnText: { fontSize: 13, fontWeight: '700', color: colors.primaryDark },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 15, fontWeight: '700', color: colors.primary },
  qtyText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    minWidth: 16,
    textAlign: 'center',
  },
  stickyCartBar: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stickyCartText: { fontSize: 15, fontWeight: '700', color: colors.white },
  stickyCartAction: { fontSize: 15, fontWeight: '700', color: colors.white },
  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    color: colors.textPrimary,
    marginTop: spacing.xs,
  },
  chipsScroll: { marginTop: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginRight: spacing.xs,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  chipTextActive: { color: colors.primary },
  listContent: { padding: spacing.md, gap: spacing.sm },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: spacing.xl,
    fontSize: 15,
  },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    alignItems: 'center',
  },
  cardMeta: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dietBox: {
    width: 14,
    height: 14,
    borderWidth: 1.5,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietDot: { width: 7, height: 7, borderRadius: 4 },
  itemName: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  itemSub: { fontSize: 13, color: colors.textSecondary },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  price: { fontSize: 16, fontWeight: '700', color: colors.primary },
  mrp: { fontSize: 13, color: colors.textMuted, textDecorationLine: 'line-through' },
  discountBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  discountText: { fontSize: 11, fontWeight: '700', color: colors.primaryDark },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  detailImageWrap: { alignItems: 'center', marginBottom: spacing.xs },
  detailTitle: { flex: 1, fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  detailSub: { fontSize: 14, color: colors.textSecondary },
  detailPrice: { fontSize: 20, fontWeight: '700', color: colors.primary },
});

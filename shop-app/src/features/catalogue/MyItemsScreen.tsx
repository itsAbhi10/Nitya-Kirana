import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ApiError } from '../../api/error';
import type { ShopItemRecord } from '../../api/shopkeeper-catalogue-api';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { ErrorBanner } from '../../components/ErrorBanner';
import { en } from '../../i18n/en';
import { formatPaiseToRupees, paiseToEditableRupees, parseRupeesToPaise } from '../../lib/money';
import { colors, radius, spacing } from '../../theme/tokens';
import { useMyShopQuery } from '../shop/useMyShop';
import { NotApprovedState } from './NotApprovedState';
import { ProductThumb } from './ProductThumb';
import { useDebouncedValue, useMyItemsQuery, useUpdateShopItemMutation } from './useCatalogue';

type ListedFilter = 'ALL' | 'LISTED' | 'HIDDEN';

export function MyItemsScreen() {
  const router = useRouter();
  const { data: shop } = useMyShopQuery();
  const isApproved = shop?.status === 'APPROVED';

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [filter, setFilter] = useState<ListedFilter>('ALL');
  const [actionError, setActionError] = useState<unknown>(null);

  const [editingItem, setEditingItem] = useState<ShopItemRecord | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [priceError, setPriceError] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch, isRefetching } = useMyItemsQuery(
    {
      search: debouncedSearch.trim() || undefined,
      isListed: filter === 'ALL' ? undefined : filter === 'LISTED',
      page: 1,
      limit: 50,
    },
    isApproved,
  );

  const updateMutation = useUpdateShopItemMutation();

  if (shop && !isApproved) {
    return <NotApprovedState status={shop.status} />;
  }

  if (isError && error instanceof ApiError && error.code === 'SHOP_NOT_APPROVED') {
    return <NotApprovedState status={shop?.status} />;
  }

  const handleToggleListed = async (item: ShopItemRecord, nextListed: boolean) => {
    setActionError(null);
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        body: { isListed: nextListed },
      });
    } catch (err) {
      setActionError(err);
    }
  };

  const openEditPrice = (item: ShopItemRecord) => {
    setEditingItem(item);
    setPriceInput(paiseToEditableRupees(item.pricePaise));
    setPriceError(null);
    setActionError(null);
  };

  const handleSavePrice = async () => {
    if (!editingItem) return;
    setPriceError(null);
    const paise = parseRupeesToPaise(priceInput);
    if (paise === null) {
      setPriceError(en.catalogue.invalidPrice);
      return;
    }
    if (paise > editingItem.mrpPaise) {
      setPriceError(en.catalogue.priceAboveMrp);
      return;
    }

    try {
      await updateMutation.mutateAsync({
        id: editingItem.id,
        body: { pricePaise: paise },
      });
      setEditingItem(null);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PRICE_ABOVE_MRP') {
        setPriceError(err.friendlyMessage);
      } else {
        setActionError(err);
      }
    }
  };

  return (
    <View style={styles.flex}>
      <View style={styles.topControls}>
        <View style={styles.actionRow}>
          <AppButton
            title={en.catalogue.addFromCatalogueBtn}
            onPress={() => router.push('/(shop)/browse-catalogue')}
            style={styles.flex}
          />
          <AppButton
            title={en.catalogue.addCustomBtn}
            variant="outline"
            onPress={() => router.push('/(shop)/custom-product')}
            style={styles.flex}
          />
        </View>

        <TextInput
          style={styles.searchInput}
          placeholder={en.catalogue.searchItemsPlaceholder}
          placeholderTextColor={colors.textSubtle}
          value={search}
          onChangeText={setSearch}
        />

        <View style={styles.filterRow}>
          {(
            [
              { key: 'ALL', label: en.catalogue.filterAll },
              { key: 'LISTED', label: en.catalogue.filterListed },
              { key: 'HIDDEN', label: en.catalogue.filterHidden },
            ] as const
          ).map((tab) => (
            <Pressable
              key={tab.key}
              onPress={() => setFilter(tab.key)}
              style={[styles.chip, filter === tab.key && styles.chipActive]}
            >
              <Text style={[styles.chipText, filter === tab.key && styles.chipTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {isError ? <ErrorBanner error={error} onRetry={() => void refetch()} /> : null}
        <ErrorBanner error={actionError} />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />
          }
          ListEmptyComponent={<Text style={styles.emptyText}>{en.catalogue.emptyItems}</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <ProductThumb thumbPath={item.product.imageUrls?.thumb} />
                <View style={styles.cardMeta}>
                  <Text style={styles.productName}>{item.product.name}</Text>
                  <Text style={styles.productSub}>
                    {[item.product.brand, item.product.packLabel].filter(Boolean).join(' · ')}
                  </Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.sellingPrice}>{formatPaiseToRupees(item.pricePaise)}</Text>
                    <Text style={styles.mrpText}>
                      {en.catalogue.mrpLabel}: {formatPaiseToRupees(item.mrpPaise)}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.switchRow}>
                  <Switch
                    value={item.isListed}
                    onValueChange={(val) => void handleToggleListed(item, val)}
                  />
                  <Text style={styles.switchLabel}>
                    {item.isListed ? en.catalogue.listedLabel : en.catalogue.hiddenLabel}
                  </Text>
                </View>
                <Pressable onPress={() => openEditPrice(item)} style={styles.editBtn}>
                  <Text style={styles.editBtnText}>{en.catalogue.editPriceTitle}</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      <Modal
        visible={Boolean(editingItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{en.catalogue.editPriceTitle}</Text>
            {editingItem ? (
              <>
                <Text style={styles.modalProduct}>{editingItem.product.name}</Text>
                <View style={styles.mrpBox}>
                  <Text style={styles.mrpBoxLabel}>
                    {en.catalogue.mrpLabel}: {formatPaiseToRupees(editingItem.mrpPaise)}
                  </Text>
                </View>
                <AppInput
                  label={en.catalogue.sellingPriceLabel}
                  keyboardType="decimal-pad"
                  value={priceInput}
                  onChangeText={setPriceInput}
                  error={priceError ?? undefined}
                />
                <View style={styles.modalActions}>
                  <AppButton
                    title={en.common.cancel}
                    variant="outline"
                    onPress={() => setEditingItem(null)}
                    style={styles.flex}
                  />
                  <AppButton
                    title={en.catalogue.savePrice}
                    loading={updateMutation.isPending}
                    onPress={() => void handleSavePrice()}
                    style={styles.flex}
                  />
                </View>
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
  topControls: {
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    color: colors.text,
  },
  filterRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  chipTextActive: { color: colors.primary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: spacing.md, gap: spacing.sm },
  emptyText: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: spacing.xl,
    fontSize: 15,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardTop: { flexDirection: 'row', gap: spacing.md },
  cardMeta: { flex: 1, gap: 4 },
  productName: { fontSize: 16, fontWeight: '700', color: colors.text },
  productSub: { fontSize: 13, color: colors.textMuted },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
  sellingPrice: { fontSize: 16, fontWeight: '700', color: colors.primary },
  mrpText: { fontSize: 13, color: colors.textMuted },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  switchLabel: { fontSize: 14, fontWeight: '600', color: colors.text },
  editBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
  },
  editBtnText: { fontSize: 13, fontWeight: '700', color: colors.primary },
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
  modalProduct: { fontSize: 15, fontWeight: '600', color: colors.textMuted },
  mrpBox: {
    backgroundColor: colors.background,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  mrpBoxLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
});

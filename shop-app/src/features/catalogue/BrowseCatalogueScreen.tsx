import { Ionicons } from '@expo/vector-icons';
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
import { ApiError } from '../../api/error';
import type { CatalogueProductItem } from '../../api/shopkeeper-catalogue-api';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { ErrorBanner } from '../../components/ErrorBanner';
import { en } from '../../i18n/en';
import { formatPaiseToRupees, paiseToEditableRupees, parseRupeesToPaise } from '../../lib/money';
import { colors, radius, spacing } from '../../theme/tokens';
import { useMyShopQuery } from '../shop/useMyShop';
import { NotApprovedState } from './NotApprovedState';
import { ProductThumb } from './ProductThumb';
import {
  useActiveCategoriesQuery,
  useBulkCreateShopItemsMutation,
  useCatalogueProductsQuery,
  useCreateShopItemMutation,
  useDebouncedValue,
} from './useCatalogue';

export function BrowseCatalogueScreen() {
  const { data: shop } = useMyShopQuery();
  const isApproved = shop?.status === 'APPROVED';

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [selectedMap, setSelectedMap] = useState<Record<string, CatalogueProductItem>>({});
  const [actionError, setActionError] = useState<unknown>(null);

  const [singleItem, setSingleItem] = useState<CatalogueProductItem | null>(null);
  const [mrpInput, setMrpInput] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  const categoriesQuery = useActiveCategoriesQuery(isApproved);
  const productsQuery = useCatalogueProductsQuery(
    {
      search: debouncedSearch.trim() || undefined,
      categoryId: selectedCategoryId,
      page: 1,
      limit: 50,
    },
    isApproved,
  );

  const createMutation = useCreateShopItemMutation();
  const bulkMutation = useBulkCreateShopItemsMutation();

  if (shop && !isApproved) {
    return <NotApprovedState status={shop.status} />;
  }

  if (
    productsQuery.isError &&
    productsQuery.error instanceof ApiError &&
    productsQuery.error.code === 'SHOP_NOT_APPROVED'
  ) {
    return <NotApprovedState status={shop?.status} />;
  }

  const toggleSelect = (item: CatalogueProductItem) => {
    if (item.myItem) return;
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[item.id]) {
        delete next[item.id];
      } else {
        next[item.id] = item;
      }
      return next;
    });
  };

  const openSingleAdd = (item: CatalogueProductItem) => {
    if (item.myItem) return;
    const defaultPaise =
      item.referenceMrpPaise && item.referenceMrpPaise > 0 ? item.referenceMrpPaise : 1000;
    const editable = paiseToEditableRupees(defaultPaise);
    setSingleItem(item);
    setMrpInput(editable);
    setPriceInput(editable);
    setModalError(null);
  };

  const handleSingleSubmit = async () => {
    if (!singleItem) return;
    setModalError(null);
    const mrpPaise = parseRupeesToPaise(mrpInput);
    const pricePaise = parseRupeesToPaise(priceInput);
    if (mrpPaise === null || pricePaise === null) {
      setModalError(en.catalogue.invalidPrice);
      return;
    }
    if (pricePaise > mrpPaise) {
      setModalError(en.catalogue.priceAboveMrp);
      return;
    }

    try {
      await createMutation.mutateAsync({
        productId: singleItem.id,
        pricePaise,
        mrpPaise,
        inStock: true,
      });
      setSingleItem(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setModalError(err.friendlyMessage);
      } else {
        setModalError(en.common.unknownError);
      }
    }
  };

  const selectedItems = Object.values(selectedMap);

  const handleBulkAdd = async () => {
    if (selectedItems.length === 0) return;
    setActionError(null);
    try {
      const payload = selectedItems.map((item) => {
        const mrp =
          item.referenceMrpPaise && item.referenceMrpPaise > 0 ? item.referenceMrpPaise : 1000;
        return {
          productId: item.id,
          pricePaise: mrp,
          mrpPaise: mrp,
        };
      });
      const res = await bulkMutation.mutateAsync({ items: payload });
      setSelectedMap({});
      Alert.alert(
        en.common.appName,
        `${en.catalogue.bulkSuccessPrefix} ${res.createdCount} ${en.catalogue.bulkSuccessSuffix}`,
      );
    } catch (err) {
      setActionError(err);
    }
  };

  return (
    <View style={styles.flex}>
      <View style={styles.topControls}>
        <TextInput
          style={styles.searchInput}
          placeholder={en.catalogue.searchMasterPlaceholder}
          placeholderTextColor={colors.textSubtle}
          value={search}
          onChangeText={setSearch}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
          <Pressable
            onPress={() => setSelectedCategoryId(undefined)}
            style={[styles.chip, !selectedCategoryId && styles.chipActive]}
          >
            <Text style={[styles.chipText, !selectedCategoryId && styles.chipTextActive]}>
              {en.catalogue.allCategories}
            </Text>
          </Pressable>
          {(categoriesQuery.data ?? []).map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => setSelectedCategoryId(cat.id)}
              style={[styles.chip, selectedCategoryId === cat.id && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, selectedCategoryId === cat.id && styles.chipTextActive]}
              >
                {cat.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {productsQuery.isError ? (
          <ErrorBanner error={productsQuery.error} onRetry={() => void productsQuery.refetch()} />
        ) : null}
        <ErrorBanner error={actionError} />
      </View>

      {productsQuery.isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={productsQuery.data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            selectedItems.length > 0 && { paddingBottom: 96 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={productsQuery.isRefetching}
              onRefresh={() => void productsQuery.refetch()}
            />
          }
          ListEmptyComponent={<Text style={styles.emptyText}>{en.catalogue.emptyMaster}</Text>}
          renderItem={({ item }) => {
            const isAdded = Boolean(item.myItem);
            const isChecked = Boolean(selectedMap[item.id]);
            return (
              <Pressable
                style={styles.card}
                onPress={() => (isAdded ? undefined : openSingleAdd(item))}
              >
                <Pressable
                  onPress={() => toggleSelect(item)}
                  disabled={isAdded}
                  style={styles.checkboxHit}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isAdded || isChecked, disabled: isAdded }}
                >
                  <Ionicons
                    name={
                      isAdded ? 'checkmark-done-circle' : isChecked ? 'checkbox' : 'square-outline'
                    }
                    size={24}
                    color={
                      isAdded ? colors.textSubtle : isChecked ? colors.primary : colors.textMuted
                    }
                  />
                </Pressable>
                <ProductThumb thumbPath={item.imageUrls?.thumb} />
                <View style={styles.cardMeta}>
                  <Text style={styles.productName}>{item.name}</Text>
                  <Text style={styles.productSub}>
                    {[item.brand, item.packLabel].filter(Boolean).join(' · ')}
                  </Text>
                  <Text style={styles.refMrp}>
                    {item.referenceMrpPaise !== null
                      ? `${en.catalogue.refMrpPrefix} ${formatPaiseToRupees(item.referenceMrpPaise)}`
                      : item.categoryPath}
                  </Text>
                </View>
                {isAdded ? (
                  <View style={styles.addedBadge}>
                    <Text style={styles.addedBadgeText}>{en.catalogue.addedBadge}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          }}
        />
      )}

      {selectedItems.length > 0 ? (
        <View style={styles.stickyBar}>
          <AppButton
            title={`${en.catalogue.bulkSelectPrefix} ${selectedItems.length} ${en.catalogue.bulkSelectSuffix}`}
            loading={bulkMutation.isPending}
            onPress={() => void handleBulkAdd()}
          />
        </View>
      ) : null}

      <Modal
        visible={Boolean(singleItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setSingleItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{en.catalogue.addItemTitle}</Text>
            {singleItem ? (
              <>
                <Text style={styles.modalProduct}>
                  {singleItem.name} ({singleItem.packLabel})
                </Text>
                <AppInput
                  label={en.catalogue.mrpLabel}
                  keyboardType="decimal-pad"
                  value={mrpInput}
                  onChangeText={setMrpInput}
                />
                <AppInput
                  label={en.catalogue.sellingPriceLabel}
                  keyboardType="decimal-pad"
                  value={priceInput}
                  onChangeText={setPriceInput}
                  error={modalError ?? undefined}
                />
                <View style={styles.modalActions}>
                  <AppButton
                    title={en.common.cancel}
                    variant="outline"
                    onPress={() => setSingleItem(null)}
                    style={styles.flex}
                  />
                  <AppButton
                    title={en.catalogue.addToShop}
                    loading={createMutation.isPending}
                    onPress={() => void handleSingleSubmit()}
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
  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.background,
    color: colors.text,
  },
  catScroll: { flexDirection: 'row' },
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  checkboxHit: { padding: 4 },
  cardMeta: { flex: 1, gap: 2 },
  productName: { fontSize: 15, fontWeight: '700', color: colors.text },
  productSub: { fontSize: 13, color: colors.textMuted },
  refMrp: { fontSize: 13, fontWeight: '600', color: colors.primary },
  addedBadge: {
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
  },
  addedBadgeText: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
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
  modalProduct: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  modalActions: { flexDirection: 'row', gap: spacing.sm },
});

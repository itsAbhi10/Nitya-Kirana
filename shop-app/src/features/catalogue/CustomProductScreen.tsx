import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '../../api/error';
import type { PackSizeUnit, ProductDietType } from '../../api/shopkeeper-catalogue-api';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { ErrorBanner } from '../../components/ErrorBanner';
import { en } from '../../i18n/en';
import { parseRupeesToPaise } from '../../lib/money';
import { colors, radius, spacing } from '../../theme/tokens';
import { useMyShopQuery } from '../shop/useMyShop';
import { NotApprovedState } from './NotApprovedState';
import { useActiveCategoriesQuery, useCreateCustomProductMutation } from './useCatalogue';

const PACK_UNITS: { value: PackSizeUnit; label: string }[] = [
  { value: 'G', label: 'g' },
  { value: 'KG', label: 'kg' },
  { value: 'ML', label: 'ml' },
  { value: 'L', label: 'l' },
  { value: 'PC', label: 'pc' },
  { value: 'M', label: 'm' },
];

const DIET_TYPES: { value: ProductDietType; label: string }[] = [
  { value: 'UNSPECIFIED', label: 'Unspecified' },
  { value: 'VEG', label: 'Veg' },
  { value: 'NON_VEG', label: 'Non-Veg' },
  { value: 'NOT_APPLICABLE', label: 'N/A' },
];

export function CustomProductScreen() {
  const router = useRouter();
  const { data: shop } = useMyShopQuery();
  const isApproved = shop?.status === 'APPROVED';

  const categoriesQuery = useActiveCategoriesQuery(isApproved);
  const createMutation = useCreateCustomProductMutation();

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [brand, setBrand] = useState('');
  const [packQty, setPackQty] = useState('1');
  const [packUnit, setPackUnit] = useState<PackSizeUnit>('KG');
  const [dietType, setDietType] = useState<ProductDietType>('UNSPECIFIED');
  const [mrpRupees, setMrpRupees] = useState('');
  const [priceRupees, setPriceRupees] = useState('');

  const [catPickerOpen, setCatPickerOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<unknown>(null);

  const flatCategories = useMemo(() => {
    const out: { id: string; label: string }[] = [];
    for (const parent of categoriesQuery.data ?? []) {
      out.push({ id: parent.id, label: parent.name });
      for (const child of parent.children) {
        out.push({ id: child.id, label: `${parent.name} > ${child.name}` });
      }
    }
    return out;
  }, [categoriesQuery.data]);

  if (shop && !isApproved) {
    return <NotApprovedState status={shop.status} />;
  }

  const handleSubmit = async () => {
    setSubmitError(null);
    const errs: Record<string, string> = {};

    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errs.name = 'Name must be 2-120 characters';
    }
    if (!categoryId) {
      errs.category = 'Select a category';
    }
    const qty = Number(packQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      errs.packQty = 'Enter a valid quantity > 0';
    }
    const mrpPaise = parseRupeesToPaise(mrpRupees);
    if (mrpPaise === null) {
      errs.mrp = en.catalogue.invalidPrice;
    }
    const pricePaise = parseRupeesToPaise(priceRupees);
    if (pricePaise === null) {
      errs.price = en.catalogue.invalidPrice;
    } else if (mrpPaise !== null && pricePaise > mrpPaise) {
      errs.price = en.catalogue.priceAboveMrp;
    }

    if (Object.keys(errs).length > 0 || mrpPaise === null || pricePaise === null) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    try {
      await createMutation.mutateAsync({
        product: {
          name: trimmedName,
          categoryId,
          brand: brand.trim() || undefined,
          packSizeValue: qty,
          packSizeUnit: packUnit,
          dietType,
        },
        pricePaise,
        mrpPaise,
      });
      Alert.alert(en.common.appName, en.catalogue.customCreatedNotice);
      router.back();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PRICE_ABOVE_MRP') {
        setFieldErrors({ price: err.friendlyMessage });
      } else {
        setSubmitError(err);
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <ErrorBanner error={submitError} />

        <AppInput
          label={en.catalogue.customNameLabel}
          value={name}
          onChangeText={setName}
          error={fieldErrors.name}
        />

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{en.catalogue.customCategoryLabel}</Text>
          <Pressable
            onPress={() => setCatPickerOpen(true)}
            style={[styles.pickerBtn, fieldErrors.category && styles.pickerBtnError]}
          >
            <Text style={categoryLabel ? styles.pickerText : styles.pickerPlaceholder}>
              {categoryLabel || en.catalogue.customCategoryLabel}
            </Text>
          </Pressable>
          {fieldErrors.category ? <Text style={styles.errText}>{fieldErrors.category}</Text> : null}
        </View>

        <AppInput label={en.catalogue.customBrandLabel} value={brand} onChangeText={setBrand} />

        <View style={styles.row}>
          <View style={styles.flex}>
            <AppInput
              label={en.catalogue.customPackQtyLabel}
              keyboardType="decimal-pad"
              value={packQty}
              onChangeText={setPackQty}
              error={fieldErrors.packQty}
            />
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{en.catalogue.customPackUnitLabel}</Text>
          <View style={styles.chipRow}>
            {PACK_UNITS.map((u) => (
              <Pressable
                key={u.value}
                onPress={() => setPackUnit(u.value)}
                style={[styles.chip, packUnit === u.value && styles.chipActive]}
              >
                <Text style={[styles.chipText, packUnit === u.value && styles.chipTextActive]}>
                  {u.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{en.catalogue.customDietLabel}</Text>
          <View style={styles.chipRow}>
            {DIET_TYPES.map((d) => (
              <Pressable
                key={d.value}
                onPress={() => setDietType(d.value)}
                style={[styles.chip, dietType === d.value && styles.chipActive]}
              >
                <Text style={[styles.chipText, dietType === d.value && styles.chipTextActive]}>
                  {d.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <AppInput
          label={en.catalogue.mrpLabel}
          keyboardType="decimal-pad"
          placeholder="e.g. 60.00"
          value={mrpRupees}
          onChangeText={setMrpRupees}
          error={fieldErrors.mrp}
        />

        <AppInput
          label={en.catalogue.sellingPriceLabel}
          keyboardType="decimal-pad"
          placeholder="e.g. 55.00"
          value={priceRupees}
          onChangeText={setPriceRupees}
          error={fieldErrors.price}
        />

        <AppButton
          title={en.catalogue.customSaveBtn}
          loading={createMutation.isPending}
          onPress={() => void handleSubmit()}
        />
      </ScrollView>

      <Modal
        visible={catPickerOpen}
        animationType="slide"
        onRequestClose={() => setCatPickerOpen(false)}
      >
        <SafeAreaView style={styles.flex}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{en.catalogue.customCategoryLabel}</Text>
            <AppButton
              title={en.common.cancel}
              variant="outline"
              onPress={() => setCatPickerOpen(false)}
            />
          </View>
          <FlatList
            data={flatCategories}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <Pressable
                style={styles.catRow}
                onPress={() => {
                  setCategoryId(item.id);
                  setCategoryLabel(item.label);
                  setCatPickerOpen(false);
                }}
              >
                <Text style={styles.catRowText}>{item.label}</Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  fieldGroup: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  pickerBtn: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  pickerBtnError: { borderColor: colors.danger },
  pickerText: { fontSize: 15, color: colors.text },
  pickerPlaceholder: { fontSize: 15, color: colors.textSubtle },
  errText: { fontSize: 12, color: colors.danger },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textMuted },
  chipTextActive: { color: colors.primary },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
  catRow: {
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  catRowText: { fontSize: 15, color: colors.text },
});

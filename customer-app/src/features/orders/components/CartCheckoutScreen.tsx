import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppApiError, parseApiError } from '@/core/http/errorMessages';
import { formatPaiseToRupees } from '@/core/money';
import { secureStorage } from '@/core/storage/secureStorage';
import { colors, radius, spacing } from '@/core/theme';
import { Button, TextInput } from '@/core/ui';
import { INDIAN_PINCODE_REGEX } from '@/features/browsing/hooks/useBrowsing';
import { ProductMediaImage } from '@/features/browsing/components/ProductMediaImage';
import {
  useCartQuery,
  useClearCartMutation,
  usePlaceOrderMutation,
  useUpdateCartItemMutation,
} from '../hooks/useCustomerOrders';

export function CartCheckoutScreen() {
  const { data: cart, isLoading, isError, error, refetch } = useCartQuery();
  const updateQtyMutation = useUpdateCartItemMutation();
  const clearCartMutation = useClearCartMutation();
  const placeOrderMutation = usePlaceOrderMutation();

  const [addressLine, setAddressLine] = useState('');
  const [landmark, setLandmark] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [pincode, setPincode] = useState('');
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [unavailableIds, setUnavailableIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    void secureStorage.getSavedPincode().then((saved) => {
      if (saved) setPincode(saved);
    });
  }, []);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.center}>
        <Text style={styles.errText}>{parseApiError(error).message}</Text>
        <Button title="Retry" variant="outline" onPress={() => void refetch()} />
      </View>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Your cart is empty</Text>
        <Text style={styles.emptySub}>Browse nearby shops to add groceries.</Text>
        <Button title="Browse Shops" onPress={() => router.replace('/(app)/dashboard')} />
      </View>
    );
  }

  const handlePlaceOrder = async () => {
    setCheckoutError(null);
    setUnavailableIds(new Set());
    const errs: Record<string, string> = {};

    if (addressLine.trim().length < 3) errs.addressLine = 'Enter your delivery address';
    if (city.trim().length < 2) errs.city = 'Enter your city';
    if (!INDIAN_PINCODE_REGEX.test(pincode.trim())) {
      errs.pincode = 'Enter a valid 6-digit Indian pincode';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    try {
      const order = await placeOrderMutation.mutateAsync({
        deliveryAddressLine: addressLine.trim(),
        deliveryLandmark: landmark.trim() || undefined,
        deliveryCity: city.trim(),
        deliveryPincode: pincode.trim(),
        deliveryNote: note.trim() || undefined,
        paymentMethod: 'COD',
      });
      router.replace(`/(app)/orders/${order.id}`);
    } catch (err) {
      const parsed = parseApiError(err);
      setCheckoutError(parsed.message);
      if (
        err instanceof AppApiError &&
        (err.code === 'CART_ITEM_UNAVAILABLE' || err.code === 'CART_PRICE_CHANGED')
      ) {
        if (Array.isArray(err.details)) {
          const ids = new Set<string>();
          for (const d of err.details) {
            if (typeof d === 'object' && d !== null && 'shopItemId' in d) {
              ids.add(String((d as { shopItemId: string }).shopItemId));
            }
          }
          setUnavailableIds(ids);
        }
        void refetch();
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>
          <Pressable
            onPress={() =>
              Alert.alert('Clear cart?', 'Remove all items from your cart?', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Clear',
                  style: 'destructive',
                  onPress: () => void clearCartMutation.mutateAsync(),
                },
              ])
            }
          >
            <Text style={styles.clearText}>Clear Cart</Text>
          </Pressable>
        </View>

        <View style={styles.shopBanner}>
          <Text style={styles.shopName}>{cart.shop.name}</Text>
          {cart.shop.deliveryTimeInfo ? (
            <Text style={styles.deliveryInfo}>{cart.shop.deliveryTimeInfo}</Text>
          ) : null}
        </View>

        {checkoutError ? (
          <View style={styles.errBox}>
            <Text style={styles.errText}>{checkoutError}</Text>
          </View>
        ) : null}

        {cart.items.map((item) => {
          const isBad = !item.isAvailable || unavailableIds.has(item.shopItemId);
          return (
            <View key={item.cartItemId} style={[styles.itemCard, isBad && styles.itemCardBad]}>
              <ProductMediaImage path={item.imageUrls?.thumb} size={52} />
              <View style={styles.itemMeta}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemSub}>
                  {item.packLabel} · {formatPaiseToRupees(item.unitPricePaise)} each
                </Text>
                {isBad ? <Text style={styles.badLabel}>Item unavailable or changed</Text> : null}
              </View>
              <View style={styles.stepper}>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() =>
                    void updateQtyMutation.mutateAsync({
                      cartItemId: item.cartItemId,
                      quantity: item.quantity - 1,
                    })
                  }
                >
                  <Text style={styles.stepBtnText}>−</Text>
                </Pressable>
                <Text style={styles.qtyText}>{item.quantity}</Text>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() =>
                    void updateQtyMutation.mutateAsync({
                      cartItemId: item.cartItemId,
                      quantity: item.quantity + 1,
                    })
                  }
                >
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
            </View>
          );
        })}

        <View style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Items Subtotal ({cart.itemCount})</Text>
            <Text style={styles.summaryVal}>{formatPaiseToRupees(cart.subtotalPaise)}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Delivery Fee</Text>
            <Text style={styles.summaryVal}>₹0.00</Text>
          </View>
          <View style={[styles.summaryRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>Total (Cash on Delivery)</Text>
            <Text style={styles.totalVal}>{formatPaiseToRupees(cart.subtotalPaise)}</Text>
          </View>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Delivery Address</Text>
          <TextInput
            label="House / Flat / Street"
            placeholder="42, 2nd Cross, Indiranagar"
            value={addressLine}
            onChangeText={setAddressLine}
            error={fieldErrors.addressLine}
          />
          <TextInput
            label="Landmark (Optional)"
            placeholder="Near Metro Station"
            value={landmark}
            onChangeText={setLandmark}
          />
          <TextInput label="City" value={city} onChangeText={setCity} error={fieldErrors.city} />
          <TextInput
            label="Pincode"
            keyboardType="number-pad"
            maxLength={6}
            value={pincode}
            onChangeText={setPincode}
            error={fieldErrors.pincode}
          />
          <TextInput
            label="Delivery Note (Optional)"
            placeholder="Ring bell once"
            value={note}
            onChangeText={setNote}
          />

          <View style={styles.codBox}>
            <Text style={styles.codTitle}>Payment Method: Cash on Delivery (COD)</Text>
            <Text style={styles.codSub}>Pay cash/UPI directly at delivery.</Text>
          </View>

          <Button
            title={`Place COD Order · ${formatPaiseToRupees(cart.subtotalPaise)}`}
            loading={placeOrderMutation.isPending}
            onPress={() => void handlePlaceOrder()}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
    backgroundColor: colors.background,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  emptySub: { fontSize: 14, color: colors.textSecondary, marginBottom: spacing.sm },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  backText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  clearText: { fontSize: 14, fontWeight: '600', color: colors.error },
  shopBanner: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  shopName: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  deliveryInfo: { fontSize: 13, color: colors.primary, marginTop: 2 },
  errBox: {
    backgroundColor: colors.errorBackground,
    borderColor: colors.error,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  errText: { color: colors.error, fontSize: 13, fontWeight: '600' },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  itemCardBad: { borderColor: colors.error, backgroundColor: colors.errorBackground },
  itemMeta: { flex: 1, gap: 2 },
  itemName: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  itemSub: { fontSize: 12, color: colors.textSecondary },
  badLabel: { fontSize: 12, color: colors.error, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 16, fontWeight: '700', color: colors.primary },
  qtyText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.textPrimary,
    minWidth: 18,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { fontSize: 14, color: colors.textSecondary },
  summaryVal: { fontSize: 14, fontWeight: '600', color: colors.textPrimary },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
    marginTop: 4,
  },
  totalLabel: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  totalVal: { fontSize: 16, fontWeight: '700', color: colors.primary },
  formCard: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
  codBox: {
    backgroundColor: colors.primaryLight,
    padding: spacing.sm,
    borderRadius: radius.md,
    marginVertical: spacing.xs,
  },
  codTitle: { fontSize: 14, fontWeight: '700', color: colors.primaryDark },
  codSub: { fontSize: 12, color: colors.primaryDark },
});

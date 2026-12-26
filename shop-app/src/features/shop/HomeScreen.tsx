import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../../components/AppButton';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { en } from '../../i18n/en';
import { colors, radius, spacing } from '../../theme/tokens';
import { useMyShopQuery } from './useMyShop';

const COMING_SOON_TILES: {
  key: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [{ key: 'sales', label: en.shop.salesTile, icon: 'bar-chart-outline' }];

export function HomeScreen() {
  const router = useRouter();
  const { data: shop, isError, error, refetch, isRefetching } = useMyShopQuery();

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <View style={styles.hero}>
        <Text style={styles.greeting}>{en.shop.homeGreeting}</Text>
        <Text style={styles.shopName}>{shop?.name || en.common.appName}</Text>
        {shop ? <StatusBadge status={shop.status} /> : null}
        <Text style={styles.subtitle}>{en.shop.approvedMessage}</Text>
      </View>

      {isError ? <ErrorBanner error={error} onRetry={() => void refetch()} /> : null}

      <View style={styles.grid}>
        <Pressable
          style={[styles.tile, styles.activeTile]}
          onPress={() => router.push('/(shop)/orders')}
        >
          <Ionicons name="receipt-outline" size={28} color={colors.primary} />
          <Text style={[styles.tileTitle, styles.activeTileTitle]}>{en.orders.title}</Text>
        </Pressable>
        <Pressable
          style={[styles.tile, styles.activeTile]}
          onPress={() => router.push('/(shop)/my-items')}
        >
          <Ionicons name="pricetags-outline" size={28} color={colors.primary} />
          <Text style={[styles.tileTitle, styles.activeTileTitle]}>
            {en.catalogue.myItemsTitle}
          </Text>
        </Pressable>
        {COMING_SOON_TILES.map((tile) => (
          <View key={tile.key} style={styles.tile} accessibilityState={{ disabled: true }}>
            <Ionicons name={tile.icon} size={28} color={colors.textSubtle} />
            <Text style={styles.tileTitle}>{tile.label}</Text>
            <View style={styles.soonBadge}>
              <Text style={styles.soonText}>{en.common.comingSoon}</Text>
            </View>
          </View>
        ))}
      </View>

      <AppButton
        title={en.shop.accountTitle}
        variant="outline"
        onPress={() => router.push('/(shop)/account')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  hero: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  greeting: {
    fontSize: 13,
    color: colors.textSubtle,
    fontWeight: '600',
  },
  shopName: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  grid: {
    gap: spacing.md,
  },
  tile: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    opacity: 0.6,
  },
  tileTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
  },
  activeTile: {
    opacity: 1,
    borderColor: colors.primary,
  },
  activeTileTitle: {
    color: colors.primary,
  },
  soonBadge: {
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  soonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSubtle,
  },
});

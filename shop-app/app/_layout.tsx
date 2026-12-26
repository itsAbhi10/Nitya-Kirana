import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Slot, useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ErrorBanner } from '../src/components/ErrorBanner';
import { useAuthStore } from '../src/features/auth/auth.store';
import { useMyShopQuery } from '../src/features/shop/useMyShop';
import { getRouteForShopStatus } from '../src/lib/status-route';
import { colors, spacing } from '../src/theme/tokens';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
    },
  },
});

function RoutingGate() {
  const router = useRouter();
  const segments = useSegments();
  const { isAuthenticated, isInitializing, initialize } = useAuthStore();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const {
    data: shop,
    isLoading: shopLoading,
    isError: shopError,
    error,
    refetch,
  } = useMyShopQuery({
    enabled: isAuthenticated && !isInitializing,
  });

  useEffect(() => {
    if (isInitializing) {
      return;
    }

    const inAuthGroup = segments[0] === '(auth)';

    if (!isAuthenticated) {
      if (!inAuthGroup) {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (!shop) {
      return;
    }

    const targetRoute = getRouteForShopStatus(shop.status);
    const currentPath = `/${segments.join('/')}`;
    const isAllowedShopSubroute = shop.status === 'APPROVED' && segments[0] === '(shop)';

    if (!isAllowedShopSubroute && currentPath !== targetRoute) {
      router.replace(targetRoute as never);
    }
  }, [isInitializing, isAuthenticated, shop, segments, router]);

  if (isInitializing || (isAuthenticated && shopLoading && !shop)) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isAuthenticated && shopError && !shop) {
    return (
      <View style={styles.errorWrap}>
        <ErrorBanner error={error} onRetry={() => void refetch()} />
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <RoutingGate />
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  errorWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
});

import { useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ShopDocumentType } from '../../api/shopkeeper-api';
import { AppButton } from '../../components/AppButton';
import { DocumentUploadCard } from '../../components/DocumentUploadCard';
import { DocumentViewerModal } from '../../components/DocumentViewerModal';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { en } from '../../i18n/en';
import { formatDateTime } from '../../lib/format';
import { colors, radius, spacing } from '../../theme/tokens';
import { useAuthStore } from '../auth/auth.store';
import { useDocumentViewer, useMyShopQuery, useUploadDocumentMutation } from '../shop/useMyShop';

export function PendingReviewScreen() {
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);
  const {
    data: shop,
    isError,
    error,
    refetch,
    isRefetching,
  } = useMyShopQuery({
    refetchInterval: isFocused ? 60_000 : false,
  });

  const uploadMutation = useUploadDocumentMutation();
  const viewer = useDocumentViewer();
  const [uploadingType, setUploadingType] = useState<ShopDocumentType | null>(null);
  const [uploadError, setUploadError] = useState<unknown>(null);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && isFocused) {
        void refetch();
      }
    });
    return () => sub.remove();
  }, [isFocused, refetch]);

  const shopActDoc = shop?.documents.find((d) => d.type === 'SHOP_ACT_LICENCE' && d.isCurrent);
  const fssaiDoc = shop?.documents.find((d) => d.type === 'FSSAI_LICENCE' && d.isCurrent);

  const handleUpload = async (
    type: ShopDocumentType,
    file: Parameters<typeof uploadMutation.mutateAsync>[0]['file'],
  ) => {
    setUploadError(null);
    setUploadingType(type);
    try {
      await uploadMutation.mutateAsync({ type, file });
    } catch (err) {
      setUploadError(err);
    } finally {
      setUploadingType(null);
    }
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <View style={styles.card}>
        {shop ? <StatusBadge status={shop.status} /> : null}
        <Text style={styles.title}>{en.onboarding.pendingTitle}</Text>
        <Text style={styles.subtitle}>{en.onboarding.pendingSubtitle}</Text>
        {shop?.submittedAt ? (
          <Text style={styles.submitted}>
            {en.onboarding.submittedOn}: {formatDateTime(shop.submittedAt)}
          </Text>
        ) : null}
        <AppButton
          title={en.onboarding.refreshNow}
          variant="secondary"
          onPress={() => void refetch()}
          loading={isRefetching}
          style={styles.refreshBtn}
        />
      </View>

      {isError ? <ErrorBanner error={error} onRetry={() => void refetch()} /> : null}
      <ErrorBanner error={uploadError} />

      <DocumentUploadCard
        title={en.files.shopActTitle}
        uploadedFileName={shopActDoc?.originalName}
        uploadedFileSize={shopActDoc?.sizeBytes}
        uploading={uploadingType === 'SHOP_ACT_LICENCE'}
        onSelectFile={(file) => void handleUpload('SHOP_ACT_LICENCE', file)}
        onViewUploaded={
          shopActDoc
            ? () => void viewer.openDocument('SHOP_ACT_LICENCE', shopActDoc.originalName)
            : undefined
        }
      />

      <DocumentUploadCard
        title={en.files.fssaiTitle}
        uploadedFileName={fssaiDoc?.originalName}
        uploadedFileSize={fssaiDoc?.sizeBytes}
        uploading={uploadingType === 'FSSAI_LICENCE'}
        onSelectFile={(file) => void handleUpload('FSSAI_LICENCE', file)}
        onViewUploaded={
          fssaiDoc
            ? () => void viewer.openDocument('FSSAI_LICENCE', fssaiDoc.originalName)
            : undefined
        }
      />

      <AppButton
        title={en.common.logout}
        variant="outline"
        onPress={() => void logout(queryClient)}
      />

      <DocumentViewerModal
        visible={Boolean(viewer.viewerImageUri)}
        title={viewer.viewerTitle}
        imageUri={viewer.viewerImageUri}
        onClose={viewer.closeViewer}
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
    paddingBottom: spacing.xl * 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textMuted,
    lineHeight: 22,
  },
  submitted: {
    fontSize: 13,
    color: colors.textSubtle,
  },
  refreshBtn: {
    marginTop: spacing.xs,
  },
});

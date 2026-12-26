import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ShopDocumentType } from '../../api/shopkeeper-api';
import { AppButton } from '../../components/AppButton';
import { DocumentUploadCard } from '../../components/DocumentUploadCard';
import { DocumentViewerModal } from '../../components/DocumentViewerModal';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { en } from '../../i18n/en';
import { colors, spacing } from '../../theme/tokens';
import { useAuthStore } from '../auth/auth.store';
import { useDocumentViewer, useMyShopQuery, useUploadDocumentMutation } from '../shop/useMyShop';

export function DocumentsScreen() {
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);
  const { data: shop, isLoading, isError, error, refetch, isRefetching } = useMyShopQuery();
  const uploadMutation = useUploadDocumentMutation();
  const viewer = useDocumentViewer();
  const [uploadingType, setUploadingType] = useState<ShopDocumentType | null>(null);
  const [uploadError, setUploadError] = useState<unknown>(null);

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
      <View style={styles.header}>
        {shop ? <StatusBadge status={shop.status} /> : null}
        <Text style={styles.title}>{en.onboarding.documentsTitle}</Text>
        <Text style={styles.subtitle}>{en.onboarding.documentsSubtitle}</Text>
      </View>

      {isError ? <ErrorBanner error={error} onRetry={() => void refetch()} /> : null}
      <ErrorBanner error={uploadError} />

      <DocumentUploadCard
        title={en.files.shopActTitle}
        uploadedFileName={shopActDoc?.originalName}
        uploadedFileSize={shopActDoc?.sizeBytes}
        uploading={uploadingType === 'SHOP_ACT_LICENCE' || isLoading}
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
        uploading={uploadingType === 'FSSAI_LICENCE' || isLoading}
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
        style={styles.logoutBtn}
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
  header: {
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 15,
    color: colors.textMuted,
  },
  logoutBtn: {
    marginTop: spacing.md,
  },
});

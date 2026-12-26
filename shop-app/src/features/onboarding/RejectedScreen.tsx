import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { ShopDocumentType } from '../../api/shopkeeper-api';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { DocumentUploadCard } from '../../components/DocumentUploadCard';
import { DocumentViewerModal } from '../../components/DocumentViewerModal';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';
import { en } from '../../i18n/en';
import { licencesStepSchema, shopStepSchema } from '../../lib/validators';
import { colors, radius, spacing } from '../../theme/tokens';
import { useAuthStore } from '../auth/auth.store';
import {
  useDocumentViewer,
  useMyShopQuery,
  useResubmitShopMutation,
  useUpdateShopMutation,
  useUploadDocumentMutation,
} from '../shop/useMyShop';

export function RejectedScreen() {
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);
  const { data: shop, isError, error, refetch, isRefetching } = useMyShopQuery();

  const uploadMutation = useUploadDocumentMutation();
  const updateShopMutation = useUpdateShopMutation();
  const resubmitMutation = useResubmitShopMutation();
  const viewer = useDocumentViewer();

  const [uploadingType, setUploadingType] = useState<ShopDocumentType | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [editForm, setEditForm] = useState({
    shopName: '',
    addressLine: '',
    city: '',
    state: '',
    pincode: '',
    shopActLicenceNumber: '',
    shopActExpiryDate: '',
    fssaiNumber: '',
    fssaiExpiryDate: '',
  });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  const shopActDoc = shop?.documents.find((d) => d.type === 'SHOP_ACT_LICENCE' && d.isCurrent);
  const fssaiDoc = shop?.documents.find((d) => d.type === 'FSSAI_LICENCE' && d.isCurrent);
  const canResubmit = Boolean(shopActDoc && fssaiDoc);

  const openEditModal = () => {
    if (!shop) return;
    setEditForm({
      shopName: shop.name,
      addressLine: shop.addressLine,
      city: shop.city,
      state: shop.state,
      pincode: shop.pincode,
      shopActLicenceNumber: shop.shopActLicenceNumber,
      shopActExpiryDate: shop.shopActExpiryDate || '',
      fssaiNumber: shop.fssaiNumber,
      fssaiExpiryDate: shop.fssaiExpiryDate || '',
    });
    setEditErrors({});
    setActionError(null);
    setEditOpen(true);
  };

  const handleSaveDetails = async () => {
    setEditErrors({});
    const shopCheck = shopStepSchema.safeParse(editForm);
    const licCheck = licencesStepSchema.safeParse(editForm);
    const errs: Record<string, string> = {};

    if (!shopCheck.success) {
      for (const issue of shopCheck.error.issues) {
        const k = String(issue.path[0]);
        if (!errs[k]) errs[k] = issue.message;
      }
    }
    if (!licCheck.success) {
      for (const issue of licCheck.error.issues) {
        const k = String(issue.path[0]);
        if (!errs[k]) errs[k] = issue.message;
      }
    }
    if (Object.keys(errs).length > 0) {
      setEditErrors(errs);
      return;
    }

    try {
      await updateShopMutation.mutateAsync({
        shopName: editForm.shopName.trim(),
        addressLine: editForm.addressLine.trim(),
        city: editForm.city.trim(),
        state: editForm.state.trim(),
        pincode: editForm.pincode.trim(),
        shopActLicenceNumber: editForm.shopActLicenceNumber.trim(),
        shopActExpiryDate: (editForm.shopActExpiryDate.trim() || null) as never,
        fssaiNumber: editForm.fssaiNumber.trim(),
        fssaiExpiryDate: editForm.fssaiExpiryDate.trim(),
      });
      setEditOpen(false);
      Alert.alert(en.common.appName, en.onboarding.detailsUpdated);
    } catch (err) {
      setActionError(err);
    }
  };

  const handleUpload = async (
    type: ShopDocumentType,
    file: Parameters<typeof uploadMutation.mutateAsync>[0]['file'],
  ) => {
    setActionError(null);
    setUploadingType(type);
    try {
      await uploadMutation.mutateAsync({ type, file });
    } catch (err) {
      setActionError(err);
    } finally {
      setUploadingType(null);
    }
  };

  const handleResubmit = async () => {
    setActionError(null);
    try {
      await resubmitMutation.mutateAsync();
      Alert.alert(en.common.appName, en.onboarding.resubmitSuccess);
    } catch (err) {
      setActionError(err);
    }
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <View style={styles.reasonCard}>
        {shop ? <StatusBadge status={shop.status} /> : null}
        <Text style={styles.title}>{en.onboarding.rejectedTitle}</Text>
        <Text style={styles.reasonLabel}>{en.onboarding.rejectedReasonLabel}</Text>
        <Text style={styles.reasonText}>{shop?.rejectionReason || '—'}</Text>
      </View>

      {isError ? <ErrorBanner error={error} onRetry={() => void refetch()} /> : null}
      <ErrorBanner error={actionError} />

      <AppButton
        title={en.onboarding.editDetails}
        variant="outline"
        onPress={openEditModal}
        style={styles.editBtn}
      />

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

      {!canResubmit ? (
        <Text style={styles.helper}>{en.onboarding.resubmitNeedBothDocs}</Text>
      ) : null}

      <AppButton
        title={en.onboarding.resubmitButton}
        disabled={!canResubmit}
        loading={resubmitMutation.isPending}
        onPress={() => void handleResubmit()}
        style={styles.resubmitBtn}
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

      <Modal visible={editOpen} animationType="slide" onRequestClose={() => setEditOpen(false)}>
        <SafeAreaView style={styles.flex}>
          <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.title}>{en.onboarding.editDetails}</Text>
            <ErrorBanner error={actionError} />
            <AppInput
              label={en.register.shopNameLabel}
              value={editForm.shopName}
              onChangeText={(v) => setEditForm((p) => ({ ...p, shopName: v }))}
              error={editErrors.shopName}
            />
            <AppInput
              label={en.register.addressLabel}
              value={editForm.addressLine}
              onChangeText={(v) => setEditForm((p) => ({ ...p, addressLine: v }))}
              error={editErrors.addressLine}
            />
            <AppInput
              label={en.register.cityLabel}
              value={editForm.city}
              onChangeText={(v) => setEditForm((p) => ({ ...p, city: v }))}
              error={editErrors.city}
            />
            <AppInput
              label={en.register.stateLabel}
              value={editForm.state}
              onChangeText={(v) => setEditForm((p) => ({ ...p, state: v }))}
              error={editErrors.state}
            />
            <AppInput
              label={en.register.pincodeLabel}
              value={editForm.pincode}
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={(v) => setEditForm((p) => ({ ...p, pincode: v }))}
              error={editErrors.pincode}
            />
            <AppInput
              label={en.register.shopActLabel}
              value={editForm.shopActLicenceNumber}
              onChangeText={(v) => setEditForm((p) => ({ ...p, shopActLicenceNumber: v }))}
              error={editErrors.shopActLicenceNumber}
            />
            <AppInput
              label={en.register.shopActExpiryLabel}
              value={editForm.shopActExpiryDate}
              onChangeText={(v) => setEditForm((p) => ({ ...p, shopActExpiryDate: v }))}
              error={editErrors.shopActExpiryDate}
            />
            <AppInput
              label={en.register.fssaiLabel}
              value={editForm.fssaiNumber}
              keyboardType="number-pad"
              maxLength={14}
              onChangeText={(v) => setEditForm((p) => ({ ...p, fssaiNumber: v }))}
              error={editErrors.fssaiNumber}
            />
            <AppInput
              label={en.register.fssaiExpiryLabel}
              value={editForm.fssaiExpiryDate}
              onChangeText={(v) => setEditForm((p) => ({ ...p, fssaiExpiryDate: v }))}
              error={editErrors.fssaiExpiryDate}
            />
            <View style={styles.modalActions}>
              <AppButton
                title={en.common.cancel}
                variant="outline"
                onPress={() => setEditOpen(false)}
                style={styles.modalBtn}
              />
              <AppButton
                title={en.common.save}
                loading={updateShopMutation.isPending}
                onPress={() => void handleSaveDetails()}
                style={styles.modalBtn}
              />
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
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
  reasonCard: {
    backgroundColor: colors.dangerLight,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.xs,
  },
  reasonLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.danger,
    textTransform: 'uppercase',
    marginTop: spacing.xs,
  },
  reasonText: {
    fontSize: 15,
    color: colors.text,
    fontWeight: '500',
  },
  editBtn: {
    marginBottom: spacing.md,
  },
  helper: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  resubmitBtn: {
    marginBottom: spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  modalBtn: {
    flex: 1,
  },
});

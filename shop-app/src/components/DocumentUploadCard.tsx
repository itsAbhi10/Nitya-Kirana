import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Text, View } from 'react-native';
import { en } from '../i18n/en';
import { processPickedImage, processPickedPdf, type PreparedUploadFile } from '../lib/files';
import { formatBytes } from '../lib/format';
import { colors, radius, spacing } from '../theme/tokens';
import { AppButton } from './AppButton';

export function DocumentUploadCard({
  title,
  selectedFile,
  uploadedFileName,
  uploadedFileSize,
  error,
  uploading = false,
  onSelectFile,
  onRemoveFile,
  onViewUploaded,
}: {
  title: string;
  selectedFile?: PreparedUploadFile | null;
  uploadedFileName?: string | null;
  uploadedFileSize?: number | null;
  error?: string | null;
  uploading?: boolean;
  onSelectFile: (file: PreparedUploadFile) => void;
  onRemoveFile?: () => void;
  onViewUploaded?: () => void;
}) {
  const [localError, setLocalError] = useState<string | null>(null);
  const displayError = error || localError;
  const hasFile = Boolean(selectedFile || uploadedFileName);

  const askOpenSettings = (permTitle: string, permBody: string) => {
    Alert.alert(permTitle, permBody, [
      { text: en.common.cancel, style: 'cancel' },
      { text: en.common.openSettings, onPress: () => void Linking.openSettings() },
    ]);
  };

  const handleTakePhoto = async () => {
    setLocalError(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      askOpenSettings(en.files.cameraPermissionTitle, en.files.cameraPermissionBody);
      return;
    }

    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      if (result.canceled || !result.assets[0]) {
        return;
      }
      const prepared = await processPickedImage(result.assets[0]);
      onSelectFile(prepared);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : en.files.processingError);
    }
  };

  const handleChooseGallery = async () => {
    setLocalError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      askOpenSettings(en.files.galleryPermissionTitle, en.files.galleryPermissionBody);
      return;
    }

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      });
      if (result.canceled || !result.assets[0]) {
        return;
      }
      const prepared = await processPickedImage(result.assets[0]);
      onSelectFile(prepared);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : en.files.processingError);
    }
  };

  const handleChoosePdf = async () => {
    setLocalError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets[0]) {
        return;
      }
      const prepared = await processPickedPdf(result.assets[0]);
      onSelectFile(prepared);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : en.files.processingError);
    }
  };

  const fileName = selectedFile?.name || uploadedFileName;
  const fileSize = selectedFile?.sizeBytes ?? uploadedFileSize ?? null;

  return (
    <View style={[styles.card, displayError ? styles.cardError : null]}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.statusRow}>
          <Ionicons
            name={hasFile ? 'checkmark-circle' : 'ellipse-outline'}
            size={18}
            color={hasFile ? colors.primary : colors.textSubtle}
          />
          <Text style={[styles.statusText, hasFile && styles.statusDone]}>
            {hasFile ? en.files.uploaded : en.files.notUploaded}
          </Text>
        </View>
      </View>

      {fileName ? (
        <View style={styles.fileInfo}>
          <Text style={styles.fileName} numberOfLines={1}>
            {fileName}
          </Text>
          {fileSize !== null ? <Text style={styles.fileSize}>{formatBytes(fileSize)}</Text> : null}
        </View>
      ) : null}

      {displayError ? <Text style={styles.errorText}>{displayError}</Text> : null}

      <View style={styles.actions}>
        <AppButton
          title={en.files.takePhoto}
          variant="outline"
          onPress={() => void handleTakePhoto()}
          loading={uploading}
          style={styles.actionBtn}
        />
        <AppButton
          title={en.files.chooseGallery}
          variant="outline"
          onPress={() => void handleChooseGallery()}
          loading={uploading}
          style={styles.actionBtn}
        />
        <AppButton
          title={en.files.choosePdf}
          variant="outline"
          onPress={() => void handleChoosePdf()}
          loading={uploading}
          style={styles.actionBtn}
        />
        {onViewUploaded && uploadedFileName ? (
          <AppButton
            title={en.files.view}
            variant="secondary"
            onPress={onViewUploaded}
            style={styles.actionBtn}
          />
        ) : null}
        {onRemoveFile && selectedFile ? (
          <AppButton
            title={en.files.remove}
            variant="danger"
            onPress={onRemoveFile}
            style={styles.actionBtn}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  cardError: {
    borderColor: colors.danger,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statusText: {
    fontSize: 13,
    color: colors.textSubtle,
    fontWeight: '600',
  },
  statusDone: {
    color: colors.primaryDark,
  },
  fileInfo: {
    backgroundColor: colors.background,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
  },
  fileSize: {
    fontSize: 12,
    color: colors.textSubtle,
    marginTop: 2,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    marginBottom: spacing.sm,
    fontWeight: '500',
  },
  actions: {
    gap: spacing.sm,
  },
  actionBtn: {
    width: '100%',
  },
});

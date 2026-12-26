import React from 'react';
import { Image, Modal, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { en } from '../i18n/en';
import { colors, spacing } from '../theme/tokens';
import { AppButton } from './AppButton';

export function DocumentViewerModal({
  visible,
  title,
  imageUri,
  onClose,
}: {
  visible: boolean;
  title: string;
  imageUri: string | null;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <AppButton title={en.common.close} variant="outline" onPress={onClose} />
        </View>
        <View style={styles.body}>
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} resizeMode="contain" />
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.md,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  body: {
    flex: 1,
    padding: spacing.md,
  },
  image: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});

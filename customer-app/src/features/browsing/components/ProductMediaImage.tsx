import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { resolveMediaUrl } from '@/core/money';
import { colors, radius } from '@/core/theme';

interface ProductMediaImageProps {
  path?: string | null;
  size?: number;
}

export function ProductMediaImage({ path, size = 56 }: ProductMediaImageProps) {
  const uri = resolveMediaUrl(path);

  if (!uri) {
    return (
      <View style={[styles.placeholder, { width: size, height: size }]}>
        <Text style={styles.placeholderText}>NK</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={[styles.image, { width: size, height: size }]}
      resizeMode="cover"
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
  },
  image: {
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
});

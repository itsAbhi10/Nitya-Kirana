import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { resolveMediaUrl } from '../../lib/money';
import { colors, radius } from '../../theme/tokens';

interface ProductThumbProps {
  thumbPath?: string | null;
  size?: number;
}

export function ProductThumb({ thumbPath, size = 56 }: ProductThumbProps) {
  const uri = resolveMediaUrl(thumbPath);

  if (!uri) {
    return (
      <View style={[styles.placeholder, { width: size, height: size }]}>
        <Ionicons name="cube-outline" size={24} color={colors.textSubtle} />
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
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
});

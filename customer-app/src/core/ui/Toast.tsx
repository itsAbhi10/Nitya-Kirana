import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { colors, radius, spacing, typography } from '@/core/theme';

export type ToastType = 'success' | 'error' | 'info';

interface ToastState {
  message: string | null;
  type: ToastType;
  visible: boolean;
  show: (message: string, type?: ToastType) => void;
  hide: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  message: null,
  type: 'info',
  visible: false,
  show: (message, type = 'info') => set({ message, type, visible: true }),
  hide: () => set({ visible: false, message: null }),
}));

export function ToastHost() {
  const { message, type, visible, hide } = useToastStore();

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      hide();
    }, 3500);
    return () => clearTimeout(timer);
  }, [visible, message, hide]);

  if (!visible || !message) {
    return null;
  }

  return (
    <SafeAreaView pointerEvents="box-none" edges={['top']} style={styles.wrapper}>
      <Pressable
        onPress={hide}
        accessibilityRole="alert"
        style={[
          styles.toast,
          type === 'success' && styles.success,
          type === 'error' && styles.error,
          type === 'info' && styles.info,
        ]}
      >
        <View style={styles.content}>
          <Text
            style={[
              styles.text,
              type === 'success' && styles.successText,
              type === 'error' && styles.errorText,
              type === 'info' && styles.infoText,
            ]}
          >
            {message}
          </Text>
        </View>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  toast: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: 1,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  success: {
    backgroundColor: colors.successBackground,
    borderColor: colors.success,
  },
  error: {
    backgroundColor: colors.errorBackground,
    borderColor: colors.error,
  },
  info: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  text: {
    ...typography.caption,
    fontWeight: '600',
    flex: 1,
  },
  successText: {
    color: colors.primaryDark,
  },
  errorText: {
    color: colors.error,
  },
  infoText: {
    color: colors.textPrimary,
  },
});

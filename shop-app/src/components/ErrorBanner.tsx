import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError } from '../api/error';
import { en } from '../i18n/en';
import { colors, radius, spacing } from '../theme/tokens';
import { AppButton } from './AppButton';

export function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const [showDetails, setShowDetails] = useState(false);

  if (!error) {
    return null;
  }

  const apiErr = error instanceof ApiError ? error : null;
  const message =
    apiErr?.friendlyMessage || (error instanceof Error ? error.message : en.common.unknownError);

  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.message}>{message}</Text>

      {apiErr?.requestId || apiErr?.code ? (
        <Pressable onPress={() => setShowDetails((prev) => !prev)} style={styles.toggle}>
          <Text style={styles.toggleText}>
            {showDetails ? en.common.hideTechnicalDetails : en.common.technicalDetails}
          </Text>
        </Pressable>
      ) : null}

      {showDetails && apiErr ? (
        <Text style={styles.details}>
          {apiErr.code}
          {apiErr.requestId ? ` · ${en.common.requestIdLabel}: ${apiErr.requestId}` : ''}
        </Text>
      ) : null}

      {onRetry ? (
        <AppButton
          title={en.common.retry}
          variant="outline"
          onPress={onRetry}
          style={styles.retryBtn}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.dangerLight,
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  message: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  toggle: {
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
  },
  toggleText: {
    color: colors.textMuted,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  details: {
    marginTop: spacing.xs,
    color: colors.textMuted,
    fontSize: 12,
  },
  retryBtn: {
    marginTop: spacing.sm,
  },
});

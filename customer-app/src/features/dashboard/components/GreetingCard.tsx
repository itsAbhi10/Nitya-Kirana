import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '@/core/theme';

export interface GreetingCardProps {
  greeting: string;
  fullName: string;
  onLogout: () => void;
  isLoggingOut?: boolean;
}

export function GreetingCard({
  greeting,
  fullName,
  onLogout,
  isLoggingOut = false,
}: GreetingCardProps) {
  const handleLogoutPress = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: onLogout },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.textGroup}>
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.name} numberOfLines={1}>
          {fullName}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log out"
        onPress={handleLogoutPress}
        disabled={isLoggingOut}
        style={({ pressed }) => [
          styles.logoutButton,
          pressed && styles.logoutPressed,
          isLoggingOut && styles.logoutDisabled,
        ]}
        hitSlop={8}
      >
        <Text style={styles.logoutText}>{isLoggingOut ? 'Logging out...' : 'Log out'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  textGroup: {
    flex: 1,
  },
  greeting: {
    ...typography.caption,
    color: colors.primaryLight,
  },
  name: {
    ...typography.h2,
    color: colors.white,
    marginTop: spacing.xs,
  },
  logoutButton: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    minHeight: 40,
    justifyContent: 'center',
  },
  logoutPressed: {
    opacity: 0.85,
  },
  logoutDisabled: {
    opacity: 0.6,
  },
  logoutText: {
    ...typography.small,
    color: colors.white,
    fontWeight: '600',
  },
});

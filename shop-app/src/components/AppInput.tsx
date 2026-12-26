import React from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radius, spacing, touchTargetMinHeight } from '../theme/tokens';

export function AppInput({
  label,
  error,
  helpText,
  rightElement,
  ...props
}: TextInputProps & {
  label: string;
  error?: string;
  helpText?: string;
  rightElement?: React.ReactNode;
}) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, error ? styles.inputError : null]}>
        <TextInput style={styles.input} placeholderTextColor={colors.textSubtle} {...props} />
        {rightElement ? <View style={styles.right}>{rightElement}</View> : null}
      </View>
      {helpText && !error ? <Text style={styles.help}>{helpText}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  inputRow: {
    minHeight: touchTargetMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
  },
  inputError: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  right: {
    marginLeft: spacing.sm,
  },
  help: {
    fontSize: 12,
    color: colors.textSubtle,
    marginTop: spacing.xs,
  },
  error: {
    fontSize: 12,
    color: colors.danger,
    marginTop: spacing.xs,
  },
});

import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ApiError, mapRegisterErrorToStep } from '../../api/error';
import { shopkeeperApi } from '../../api/shopkeeper-api';
import { AppButton } from '../../components/AppButton';
import { AppInput } from '../../components/AppInput';
import { DocumentUploadCard } from '../../components/DocumentUploadCard';
import { ErrorBanner } from '../../components/ErrorBanner';
import { en } from '../../i18n/en';
import type { PreparedUploadFile } from '../../lib/files';
import {
  INDIAN_STATES,
  licencesStepSchema,
  normalizeIndianPhone,
  ownerStepSchema,
  shopStepSchema,
} from '../../lib/validators';
import { colors, radius, spacing, touchTargetMinHeight } from '../../theme/tokens';
import { useAuthStore } from './auth.store';

export interface RegisterDraft {
  ownerName: string;
  phone: string;
  password: string;
  confirmPassword: string;
  email: string;
  shopName: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  shopActLicenceNumber: string;
  shopActExpiryDate: string;
  fssaiNumber: string;
  fssaiExpiryDate: string;
}

const INITIAL_DRAFT: RegisterDraft = {
  ownerName: '',
  phone: '',
  password: '',
  confirmPassword: '',
  email: '',
  shopName: '',
  addressLine: '',
  city: '',
  state: '',
  pincode: '',
  shopActLicenceNumber: '',
  shopActExpiryDate: '',
  fssaiNumber: '',
  fssaiExpiryDate: '',
};

export function RegisterWizardScreen() {
  const router = useRouter();
  const { setRegisteredSuccess } = useAuthStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [draft, setDraft] = useState<RegisterDraft>(INITIAL_DRAFT);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [shopActDoc, setShopActDoc] = useState<PreparedUploadFile | null>(null);
  const [fssaiDoc, setFssaiDoc] = useState<PreparedUploadFile | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [statePickerOpen, setStatePickerOpen] = useState(false);
  const [dateTarget, setDateTarget] = useState<'shopActExpiryDate' | 'fssaiExpiryDate' | null>(
    null,
  );
  const [minExpiryDate] = useState(() => new Date(Date.now() + 86400 * 1000));

  const updateField = (key: keyof RegisterDraft, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validateCurrentStep = (): boolean => {
    setFieldErrors({});
    if (step === 1) {
      const res = ownerStepSchema.safeParse(draft);
      if (!res.success) {
        const nextErrs: Record<string, string> = {};
        for (const issue of res.error.issues) {
          const k = String(issue.path[0] || 'ownerName');
          if (!nextErrs[k]) nextErrs[k] = issue.message;
        }
        setFieldErrors(nextErrs);
        return false;
      }
      return true;
    }

    if (step === 2) {
      const res = shopStepSchema.safeParse(draft);
      if (!res.success) {
        const nextErrs: Record<string, string> = {};
        for (const issue of res.error.issues) {
          const k = String(issue.path[0] || 'shopName');
          if (!nextErrs[k]) nextErrs[k] = issue.message;
        }
        setFieldErrors(nextErrs);
        return false;
      }
      return true;
    }

    if (step === 3) {
      const res = licencesStepSchema.safeParse(draft);
      if (!res.success) {
        const nextErrs: Record<string, string> = {};
        for (const issue of res.error.issues) {
          const k = String(issue.path[0] || 'shopActLicenceNumber');
          if (!nextErrs[k]) nextErrs[k] = issue.message;
        }
        setFieldErrors(nextErrs);
        return false;
      }
      return true;
    }

    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (step < 4) {
      setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
    }
  };

  const handleBack = () => {
    setSubmitError(null);
    if (step > 1) {
      setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
    } else {
      router.back();
    }
  };

  const submitRegistration = async (includeDocuments: boolean) => {
    setSubmitError(null);
    setDocError(null);
    setIsSubmitting(true);

    const normalizedPhone = normalizeIndianPhone(draft.phone) ?? draft.phone.trim();
    const formData = new FormData();
    formData.append('ownerName', draft.ownerName.trim());
    formData.append('phone', normalizedPhone);
    formData.append('password', draft.password);
    if (draft.email.trim()) {
      formData.append('email', draft.email.trim().toLowerCase());
    }
    formData.append('shopName', draft.shopName.trim());
    formData.append('addressLine', draft.addressLine.trim());
    formData.append('city', draft.city.trim());
    formData.append('state', draft.state.trim());
    formData.append('pincode', draft.pincode.trim());
    formData.append('shopActLicenceNumber', draft.shopActLicenceNumber.trim());
    if (draft.shopActExpiryDate.trim()) {
      formData.append('shopActExpiryDate', draft.shopActExpiryDate.trim());
    }
    formData.append('fssaiNumber', draft.fssaiNumber.trim());
    formData.append('fssaiExpiryDate', draft.fssaiExpiryDate.trim());

    if (includeDocuments && shopActDoc) {
      formData.append('shopActDocument', {
        uri: shopActDoc.uri,
        name: shopActDoc.name,
        type: shopActDoc.type,
      } as unknown as Blob);
    }
    if (includeDocuments && fssaiDoc) {
      formData.append('fssaiDocument', {
        uri: fssaiDoc.uri,
        name: fssaiDoc.name,
        type: fssaiDoc.type,
      } as unknown as Blob);
    }

    try {
      await shopkeeperApi.register(formData);
      setRegisteredSuccess(normalizedPhone);
      router.replace('/(auth)/login');
    } catch (err) {
      setSubmitError(err);
      if (err instanceof ApiError) {
        const mapped = mapRegisterErrorToStep(err);
        setStep(mapped.step);
        if (mapped.field === 'documents') {
          setDocError(mapped.message);
        } else if (mapped.field) {
          setFieldErrors({ [mapped.field]: mapped.message });
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepTitle =
    step === 1
      ? en.register.step1Title
      : step === 2
        ? en.register.step2Title
        : step === 3
          ? en.register.step3Title
          : en.register.step4Title;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.stepLabel}>
          {en.register.stepIndicator.replace('{{current}}', String(step)).replace('{{total}}', '4')}
        </Text>
        <Text style={styles.title}>{stepTitle}</Text>

        <View style={styles.progressBar}>
          {[1, 2, 3, 4].map((idx) => (
            <View
              key={idx}
              style={[styles.progressSeg, idx <= step ? styles.progressActive : null]}
            />
          ))}
        </View>

        <ErrorBanner error={submitError} />

        {step === 1 ? (
          <View>
            <AppInput
              label={en.register.ownerNameLabel}
              placeholder={en.register.ownerNamePlaceholder}
              value={draft.ownerName}
              onChangeText={(v) => updateField('ownerName', v)}
              error={fieldErrors.ownerName}
            />
            <AppInput
              label={en.auth.phoneLabel}
              placeholder={en.auth.phonePlaceholder}
              keyboardType="phone-pad"
              value={draft.phone}
              onChangeText={(v) => updateField('phone', v)}
              error={fieldErrors.phone}
            />
            <AppInput
              label={en.auth.passwordLabel}
              placeholder={en.auth.passwordPlaceholder}
              helpText={en.register.passwordHint}
              secureTextEntry
              autoCapitalize="none"
              value={draft.password}
              onChangeText={(v) => updateField('password', v)}
              error={fieldErrors.password}
            />
            <AppInput
              label={en.auth.confirmPasswordLabel}
              placeholder={en.auth.confirmPasswordPlaceholder}
              secureTextEntry
              autoCapitalize="none"
              value={draft.confirmPassword}
              onChangeText={(v) => updateField('confirmPassword', v)}
              error={fieldErrors.confirmPassword}
            />
            <AppInput
              label={en.register.emailLabel}
              placeholder={en.register.emailPlaceholder}
              keyboardType="email-address"
              autoCapitalize="none"
              value={draft.email}
              onChangeText={(v) => updateField('email', v)}
              error={fieldErrors.email}
            />
          </View>
        ) : null}

        {step === 2 ? (
          <View>
            <AppInput
              label={en.register.shopNameLabel}
              placeholder={en.register.shopNamePlaceholder}
              value={draft.shopName}
              onChangeText={(v) => updateField('shopName', v)}
              error={fieldErrors.shopName}
            />
            <AppInput
              label={en.register.addressLabel}
              placeholder={en.register.addressPlaceholder}
              value={draft.addressLine}
              onChangeText={(v) => updateField('addressLine', v)}
              error={fieldErrors.addressLine}
            />
            <AppInput
              label={en.register.cityLabel}
              placeholder={en.register.cityPlaceholder}
              value={draft.city}
              onChangeText={(v) => updateField('city', v)}
              error={fieldErrors.city}
            />

            <View style={styles.pickerField}>
              <Text style={styles.pickerLabel}>{en.register.stateLabel}</Text>
              <Pressable
                style={[styles.pickerBtn, fieldErrors.state ? styles.pickerError : null]}
                onPress={() => setStatePickerOpen(true)}
              >
                <Text style={draft.state ? styles.pickerValue : styles.pickerPlaceholder}>
                  {draft.state || en.register.statePlaceholder}
                </Text>
              </Pressable>
              {fieldErrors.state ? <Text style={styles.errorText}>{fieldErrors.state}</Text> : null}
            </View>

            <AppInput
              label={en.register.pincodeLabel}
              placeholder={en.register.pincodePlaceholder}
              keyboardType="number-pad"
              maxLength={6}
              value={draft.pincode}
              onChangeText={(v) => updateField('pincode', v)}
              error={fieldErrors.pincode}
            />
          </View>
        ) : null}

        {step === 3 ? (
          <View>
            <AppInput
              label={en.register.shopActLabel}
              placeholder={en.register.shopActPlaceholder}
              helpText={en.register.shopActHelp}
              autoCapitalize="characters"
              value={draft.shopActLicenceNumber}
              onChangeText={(v) => updateField('shopActLicenceNumber', v)}
              error={fieldErrors.shopActLicenceNumber}
            />

            <AppInput
              label={en.register.shopActExpiryLabel}
              placeholder={en.register.selectDate}
              value={draft.shopActExpiryDate}
              onChangeText={(v) => updateField('shopActExpiryDate', v)}
              error={fieldErrors.shopActExpiryDate}
              rightElement={
                <View style={styles.dateActions}>
                  {Platform.OS !== 'web' ? (
                    <Pressable onPress={() => setDateTarget('shopActExpiryDate')}>
                      <Text style={styles.dateBtnText}>Pick</Text>
                    </Pressable>
                  ) : null}
                  {draft.shopActExpiryDate ? (
                    <Pressable onPress={() => updateField('shopActExpiryDate', '')}>
                      <Text style={styles.clearBtnText}>{en.register.clearDate}</Text>
                    </Pressable>
                  ) : null}
                </View>
              }
            />

            <AppInput
              label={en.register.fssaiLabel}
              placeholder={en.register.fssaiPlaceholder}
              helpText={en.register.fssaiHelp}
              keyboardType="number-pad"
              maxLength={14}
              value={draft.fssaiNumber}
              onChangeText={(v) => updateField('fssaiNumber', v)}
              error={fieldErrors.fssaiNumber}
            />

            <AppInput
              label={en.register.fssaiExpiryLabel}
              placeholder={en.register.selectDate}
              value={draft.fssaiExpiryDate}
              onChangeText={(v) => updateField('fssaiExpiryDate', v)}
              error={fieldErrors.fssaiExpiryDate}
              rightElement={
                Platform.OS !== 'web' ? (
                  <Pressable onPress={() => setDateTarget('fssaiExpiryDate')}>
                    <Text style={styles.dateBtnText}>Pick</Text>
                  </Pressable>
                ) : undefined
              }
            />
          </View>
        ) : null}

        {step === 4 ? (
          <View>
            <DocumentUploadCard
              title={en.files.shopActTitle}
              selectedFile={shopActDoc}
              error={docError}
              onSelectFile={(file) => {
                setDocError(null);
                setShopActDoc(file);
              }}
              onRemoveFile={() => setShopActDoc(null)}
            />

            <DocumentUploadCard
              title={en.files.fssaiTitle}
              selectedFile={fssaiDoc}
              error={docError}
              onSelectFile={(file) => {
                setDocError(null);
                setFssaiDoc(file);
              }}
              onRemoveFile={() => setFssaiDoc(null)}
            />
          </View>
        ) : null}

        <View style={styles.navRow}>
          <AppButton
            title={en.common.back}
            variant="outline"
            onPress={handleBack}
            style={styles.navBtn}
          />
          {step < 4 ? (
            <AppButton title={en.common.next} onPress={handleNext} style={styles.navBtn} />
          ) : (
            <AppButton
              title={en.common.submit}
              onPress={() => void submitRegistration(true)}
              loading={isSubmitting}
              style={styles.navBtn}
            />
          )}
        </View>

        {step === 4 ? (
          <Pressable
            onPress={() => void submitRegistration(false)}
            disabled={isSubmitting}
            style={styles.laterLink}
          >
            <Text style={styles.laterText}>{en.register.uploadLater}</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      <Modal
        visible={statePickerOpen}
        animationType="slide"
        onRequestClose={() => setStatePickerOpen(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{en.register.stateLabel}</Text>
            <AppButton
              title={en.common.close}
              variant="outline"
              onPress={() => setStatePickerOpen(false)}
            />
          </View>
          <FlatList
            data={INDIAN_STATES}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <Pressable
                style={styles.stateItem}
                onPress={() => {
                  updateField('state', item);
                  setStatePickerOpen(false);
                }}
              >
                <Text style={styles.stateItemText}>{item}</Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>

      {dateTarget ? (
        <DateTimePicker
          value={minExpiryDate}
          mode="date"
          minimumDate={minExpiryDate}
          onChange={(_event, selectedDate) => {
            const target = dateTarget;
            setDateTarget(null);
            if (selectedDate && target) {
              updateField(target, selectedDate.toISOString().slice(0, 10));
            }
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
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
  stepLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  progressBar: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  progressSeg: {
    flex: 1,
    height: 6,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  progressActive: {
    backgroundColor: colors.primary,
  },
  pickerField: {
    marginBottom: spacing.md,
  },
  pickerLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  pickerBtn: {
    minHeight: touchTargetMinHeight,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  pickerError: {
    borderColor: colors.danger,
  },
  pickerValue: {
    fontSize: 16,
    color: colors.text,
  },
  pickerPlaceholder: {
    fontSize: 16,
    color: colors.textSubtle,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginTop: spacing.xs,
  },
  dateActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dateBtnText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  clearBtnText: {
    color: colors.textSubtle,
    fontSize: 13,
  },
  navRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  navBtn: {
    flex: 1,
  },
  laterLink: {
    alignItems: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
  },
  laterText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  stateItem: {
    minHeight: touchTargetMinHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  stateItemText: {
    fontSize: 16,
    color: colors.text,
  },
});

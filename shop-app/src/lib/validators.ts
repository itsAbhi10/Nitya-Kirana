import { z } from 'zod';

export const INDIAN_PHONE_REGEX = /^(?:\+91|91)?([6-9]\d{9})$/;
export const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
export const PINCODE_REGEX = /^\d{6}$/;
export const SHOP_ACT_REGEX = /^[A-Za-z0-9/\- ]{5,30}$/;
export const FSSAI_REGEX = /^\d{14}$/;
export const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
] as const;

export function normalizeIndianPhone(raw: string): string | null {
  const match = INDIAN_PHONE_REGEX.exec(raw.trim());
  if (!match) {
    return null;
  }
  return `+91${match[1]}`;
}

export function isValidIndianPhone(raw: string): boolean {
  return normalizeIndianPhone(raw) !== null;
}

export function isValidPassword(raw: string): boolean {
  return PASSWORD_POLICY_REGEX.test(raw);
}

export function isValidPincode(raw: string): boolean {
  return PINCODE_REGEX.test(raw.trim());
}

export function isValidShopActLicence(raw: string): boolean {
  return SHOP_ACT_REGEX.test(raw.trim());
}

export function isValidFssaiNumber(raw: string): boolean {
  return FSSAI_REGEX.test(raw.trim());
}

export function getTodayInIndia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export function isFutureDateInIndia(dateStr: string, todayIndia = getTodayInIndia()): boolean {
  if (!DATE_YYYY_MM_DD_REGEX.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const isRealDate =
    utc.getUTCFullYear() === y && utc.getUTCMonth() === m - 1 && utc.getUTCDate() === d;
  return isRealDate && dateStr > todayIndia;
}

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, 'Mobile number is required')
    .refine(isValidIndianPhone, 'Enter a valid 10-digit Indian mobile number (starting 6-9)'),
  password: z.string().min(1, 'Password is required'),
});

export const ownerStepSchema = z
  .object({
    ownerName: z.string().trim().min(2, 'Name must be 2-60 characters').max(60),
    phone: z
      .string()
      .trim()
      .refine(isValidIndianPhone, 'Enter a valid 10-digit Indian mobile number (starting 6-9)'),
    password: z
      .string()
      .refine(isValidPassword, '8-64 characters with at least one letter and one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    email: z
      .string()
      .trim()
      .refine((v) => v === '' || z.string().email().safeParse(v).success, 'Enter a valid email')
      .optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const shopStepSchema = z.object({
  shopName: z.string().trim().min(2, 'Shop name must be 2-80 characters').max(80),
  addressLine: z.string().trim().min(2, 'Address is required').max(255),
  city: z.string().trim().min(2, 'City is required').max(80),
  state: z.string().trim().min(2, 'State is required').max(80),
  pincode: z.string().trim().refine(isValidPincode, 'Pincode must be exactly 6 digits'),
});

export const licencesStepSchema = z.object({
  shopActLicenceNumber: z
    .string()
    .trim()
    .refine(isValidShopActLicence, '5-30 characters (letters, digits, /, -, space)'),
  shopActExpiryDate: z
    .string()
    .trim()
    .refine(
      (val) => val === '' || isFutureDateInIndia(val),
      'Expiry date must be in the future (YYYY-MM-DD)',
    )
    .optional(),
  fssaiNumber: z.string().trim().refine(isValidFssaiNumber, 'FSSAI must be exactly 14 digits'),
  fssaiExpiryDate: z
    .string()
    .trim()
    .refine((val) => isFutureDateInIndia(val), 'FSSAI expiry date must be in the future'),
});

export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:3000/api/v1';

export const FOSCOS_OFFICIAL_URL = 'https://foscos.fssai.gov.in';

export const SHOP_STATUSES = [
  'PENDING_REVIEW',
  'PENDING_DOCUMENTS',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const;

export type ShopStatusValue = (typeof SHOP_STATUSES)[number];

export const SHOP_STATUS_LABELS: Record<ShopStatusValue, string> = {
  PENDING_REVIEW: 'Pending review',
  PENDING_DOCUMENTS: 'Pending documents',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

export const QUICK_REJECT_REASONS = [
  'Document unreadable or blurry',
  'Licence expired',
  'Licence number does not match document',
  'Wrong document uploaded',
] as const;

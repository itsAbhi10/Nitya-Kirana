import { en } from '../i18n/en';

export interface BackendErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    requestId?: string;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;
  readonly friendlyMessage: string;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details;
    this.requestId = params.requestId;
    this.friendlyMessage = mapErrorCodeToMessage(params.code, params.message, params.status);
  }
}

export function mapErrorCodeToMessage(
  code: string,
  fallbackMessage?: string,
  status?: number,
): string {
  switch (code) {
    case 'NETWORK_ERROR':
      return en.common.networkError;
    case 'INVALID_CREDENTIALS':
      return en.auth.invalidCredentials;
    case 'ACCOUNT_LOCKED':
      return en.auth.accountLocked;
    case 'ACCOUNT_BLOCKED':
      return en.auth.accountBlocked;
    case 'TOO_MANY_REQUESTS':
      return en.auth.tooManyRequests;
    case 'UNAUTHORIZED':
    case 'INVALID_REFRESH_TOKEN':
      return en.common.sessionExpired;
    case 'PHONE_ALREADY_REGISTERED':
      return en.register.duplicatePhone;
    case 'FSSAI_ALREADY_REGISTERED':
      return en.register.duplicateFssai;
    case 'SHOP_ACT_ALREADY_REGISTERED':
      return en.register.duplicateShopAct;
    case 'FILE_TOO_LARGE':
      return en.files.tooLarge;
    case 'UNSUPPORTED_FILE_TYPE':
      return en.files.unsupportedType;
    case 'SHOP_LOCKED':
      return en.shop.lockedNotice;
    case 'SHOP_NOT_APPROVED':
      return en.catalogue.notApprovedBody;
    case 'PRICE_ABOVE_MRP':
      return en.catalogue.priceAboveMrp;
    case 'ITEM_ALREADY_ADDED':
      return en.catalogue.itemAlreadyAdded;
    case 'CUSTOM_PRODUCT_LIMIT':
      return en.catalogue.customLimitReached;
    case 'DUPLICATE_PRODUCT':
      return en.catalogue.duplicateCustomProduct;
    default:
      if (status === 429) return en.auth.tooManyRequests;
      if (status === 423) return en.auth.accountLocked;
      if (status === 413) return en.files.tooLarge;
      if (status === 415) return en.files.unsupportedType;
      return fallbackMessage || en.common.unknownError;
  }
}

export function parseApiError(status: number, body: unknown): ApiError {
  if (typeof body === 'object' && body !== null && 'error' in body) {
    const err = (body as BackendErrorPayload).error;
    if (err) {
      return new ApiError({
        status,
        code: err.code || `HTTP_${status}`,
        message: err.message || `Request failed (${status})`,
        details: err.details,
        requestId: err.requestId,
      });
    }
  }

  return new ApiError({
    status,
    code: `HTTP_${status}`,
    message: `Request failed (${status})`,
  });
}

export interface MappedRegisterError {
  step: 1 | 2 | 3 | 4;
  field?: string;
  message: string;
}

const FIELD_TO_STEP: Record<string, 1 | 2 | 3 | 4> = {
  ownerName: 1,
  phone: 1,
  password: 1,
  email: 1,
  shopName: 2,
  addressLine: 2,
  city: 2,
  state: 2,
  pincode: 2,
  shopActLicenceNumber: 3,
  shopActExpiryDate: 3,
  fssaiNumber: 3,
  fssaiExpiryDate: 3,
  shopActDocument: 4,
  fssaiDocument: 4,
};

export function mapRegisterErrorToStep(err: ApiError): MappedRegisterError {
  if (err.code === 'PHONE_ALREADY_REGISTERED') {
    return { step: 1, field: 'phone', message: err.friendlyMessage };
  }
  if (err.code === 'FSSAI_ALREADY_REGISTERED') {
    return { step: 3, field: 'fssaiNumber', message: err.friendlyMessage };
  }
  if (err.code === 'SHOP_ACT_ALREADY_REGISTERED') {
    return { step: 3, field: 'shopActLicenceNumber', message: err.friendlyMessage };
  }
  if (err.code === 'FILE_TOO_LARGE' || err.code === 'UNSUPPORTED_FILE_TYPE') {
    return { step: 4, field: 'documents', message: err.friendlyMessage };
  }
  if (err.code === 'VALIDATION_ERROR' && Array.isArray(err.details) && err.details.length > 0) {
    const firstDetail = String(err.details[0]);
    for (const [field, step] of Object.entries(FIELD_TO_STEP)) {
      if (firstDetail.toLowerCase().includes(field.toLowerCase())) {
        return { step, field, message: firstDetail };
      }
    }
    return { step: 1, message: firstDetail };
  }

  return { step: 4, message: err.friendlyMessage };
}

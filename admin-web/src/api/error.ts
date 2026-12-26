export interface BackendErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
    requestId?: string;
  };
}

const FRIENDLY_ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'Invalid phone number or password. Please check and try again.',
  ACCOUNT_LOCKED:
    'Too many failed login attempts. Your account is temporarily locked for 15 minutes.',
  ACCOUNT_BLOCKED: 'Your account has been blocked. Contact the system owner.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a minute and try again.',
  UNAUTHORIZED: 'Your session is missing or expired. Please log in again.',
  INVALID_REFRESH_TOKEN: 'Your session has expired. Please log in again.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  SHOP_NOT_FOUND: 'Shop record could not be found.',
  DOCUMENT_NOT_FOUND: 'Document file could not be found.',
  INVALID_STATE_TRANSITION:
    'This shop status has changed (possibly by another admin). The page has been refreshed.',
  DOCUMENTS_INCOMPLETE: 'Both Shop Act and FSSAI documents are required before approval.',
  CATEGORY_DEPTH_EXCEEDED: 'Categories can only be nested up to 2 levels deep.',
  DUPLICATE_CATEGORY: 'A category with this code or sibling name already exists.',
  DUPLICATE_PRODUCT: 'A product with this code, barcode, or name/pack/brand already exists.',
  TAX_DETAILS_MISSING: 'Both HSN code and GST rate percent are required before verifying tax.',
  IMPORT_INVALID_HEADER: 'CSV header does not match the required column format.',
  IMPORT_TOO_MANY_ROWS: 'CSV file exceeds the maximum allowed 5,000 rows.',
  FILE_TOO_LARGE: 'File exceeds the maximum allowed size of 2 MB.',
  UNSUPPORTED_FILE_TYPE: 'Only JPG, PNG, and WebP images are allowed.',
  VALIDATION_ERROR: 'Please check the entered fields and try again.',
  NETWORK_ERROR: 'Unable to reach the server. Check your connection and try again.',
};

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
    this.friendlyMessage = mapErrorToFriendlyMessage(params.code, params.message, params.status);
  }
}

export function mapErrorToFriendlyMessage(
  code: string,
  fallbackMessage?: string,
  status?: number,
): string {
  if (FRIENDLY_ERROR_MESSAGES[code]) {
    return FRIENDLY_ERROR_MESSAGES[code];
  }
  if (status === 429) {
    return FRIENDLY_ERROR_MESSAGES.TOO_MANY_REQUESTS;
  }
  if (status === 423) {
    return FRIENDLY_ERROR_MESSAGES.ACCOUNT_LOCKED;
  }
  return fallbackMessage || 'Something went wrong. Please try again.';
}

export function parseApiError(status: number, body: unknown): ApiError {
  if (typeof body === 'object' && body !== null && 'error' in body) {
    const err = (body as BackendErrorPayload).error;
    if (err) {
      return new ApiError({
        status,
        code: err.code || `HTTP_${status}`,
        message: err.message || `Request failed with status ${status}`,
        details: err.details,
        requestId: err.requestId,
      });
    }
  }

  return new ApiError({
    status,
    code: `HTTP_${status}`,
    message: `Request failed with status ${status}`,
  });
}

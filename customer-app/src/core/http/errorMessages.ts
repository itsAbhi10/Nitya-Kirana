import { isAxiosError } from 'axios';

export interface BackendErrorDetail {
  field?: string;
  message?: string;
}

export interface BackendErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string> | BackendErrorDetail[];
    requestId?: string;
  };
}

export const ERROR_CODE_MESSAGES: Record<string, string> = {
  PHONE_ALREADY_REGISTERED: 'This mobile number is already registered. Please log in.',
  VALIDATION_ERROR: 'Please check the highlighted fields and try again.',
  INVALID_CREDENTIALS: 'Incorrect mobile number or password.',
  ACCOUNT_LOCKED: 'Your account is temporarily locked. Please try again later.',
  ACCOUNT_BLOCKED: 'Your account has been blocked. Please contact support.',
  INVALID_REFRESH_TOKEN: 'Session expired. Please log in again.',
  TOO_MANY_REQUESTS: 'Too many attempts. Please wait a moment and try again.',
  RATE_LIMITED: 'Too many attempts. Please wait a moment and try again.',
  NETWORK_ERROR: 'Cannot reach the server. Please check your internet connection and try again.',
  TIMEOUT: 'The request timed out. Please try again.',
  UNKNOWN_ERROR: 'Something went wrong. Please try again.',
};

export class AppApiError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly details?: Record<string, string> | BackendErrorDetail[];

  constructor(
    message: string,
    code = 'UNKNOWN_ERROR',
    status?: number,
    details?: Record<string, string> | BackendErrorDetail[],
  ) {
    super(message);
    this.name = 'AppApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getFriendlyErrorMessage(code?: string, status?: number, fallback?: string): string {
  if (code && ERROR_CODE_MESSAGES[code]) {
    return ERROR_CODE_MESSAGES[code];
  }
  if (status === 429) {
    return ERROR_CODE_MESSAGES.TOO_MANY_REQUESTS;
  }
  if (fallback && fallback.trim().length > 0) {
    return fallback;
  }
  return ERROR_CODE_MESSAGES.UNKNOWN_ERROR;
}

export function parseApiError(error: unknown): AppApiError {
  if (error instanceof AppApiError) {
    return error;
  }

  if (isAxiosError<BackendErrorBody>(error)) {
    if (error.code === 'ECONNABORTED') {
      return new AppApiError(ERROR_CODE_MESSAGES.TIMEOUT, 'TIMEOUT');
    }

    if (!error.response) {
      return new AppApiError(ERROR_CODE_MESSAGES.NETWORK_ERROR, 'NETWORK_ERROR');
    }

    const status = error.response.status;
    const payload = error.response.data?.error;
    const code = payload?.code ?? (status === 429 ? 'TOO_MANY_REQUESTS' : 'UNKNOWN_ERROR');
    const message = getFriendlyErrorMessage(code, status, payload?.message);

    return new AppApiError(message, code, status, payload?.details);
  }

  if (error instanceof Error) {
    return new AppApiError(error.message || ERROR_CODE_MESSAGES.UNKNOWN_ERROR);
  }

  return new AppApiError(ERROR_CODE_MESSAGES.UNKNOWN_ERROR);
}

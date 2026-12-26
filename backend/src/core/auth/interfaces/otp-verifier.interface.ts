export const OTP_VERIFIER = Symbol('OTP_VERIFIER');

export interface OtpVerificationContext {
  phone: string;
  purpose: 'register' | 'login';
}

/**
 * Extension point for future OTP verification during register/login
 * without changing endpoint request/response shapes.
 */
export interface OtpVerifier {
  verifyIfRequired(context: OtpVerificationContext): Promise<void>;
}

export class NoopOtpVerifier implements OtpVerifier {
  async verifyIfRequired(): Promise<void> {
    // No-op until OTP verification is enabled in a future milestone
  }
}

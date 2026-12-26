/**
 * Money Helper & Policy Note:
 * All monetary values in Nitya-Kirana MUST be stored, passed, and computed
 * as integer paise (1 INR = 100 paise). Never use floating-point arithmetic
 * for money calculations.
 */

export const PAISE_PER_INR = 100;

/**
 * Ensures a monetary value is a safe integer in paise.
 */
export function assertIntegerPaise(amountPaise: number, label = 'amountPaise'): number {
  if (!Number.isSafeInteger(amountPaise)) {
    throw new TypeError(`${label} must be a safe integer in paise, received: ${amountPaise}`);
  }
  return amountPaise;
}

/**
 * Sums one or more integer paise amounts safely.
 */
export function addPaise(...amounts: number[]): number {
  let total = 0;
  for (const amount of amounts) {
    assertIntegerPaise(amount);
    total += amount;
  }
  return assertIntegerPaise(total, 'totalPaise');
}

/**
 * Formats integer paise as an INR string for display/logging only (e.g. "125.50").
 */
export function formatPaiseAsInr(amountPaise: number): string {
  assertIntegerPaise(amountPaise);
  const sign = amountPaise < 0 ? '-' : '';
  const abs = Math.abs(amountPaise);
  const rupees = Math.floor(abs / PAISE_PER_INR);
  const paise = abs % PAISE_PER_INR;
  return `${sign}${rupees}.${paise.toString().padStart(2, '0')}`;
}

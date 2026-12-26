import { describe, expect, it } from 'vitest';
import { mapErrorToFriendlyMessage, parseApiError } from './error';

describe('API error mapping', () => {
  it('maps known error codes to friendly messages and preserves requestId', () => {
    const err = parseApiError(401, {
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid phone number or password',
        requestId: 'req-123',
      },
    });

    expect(err.code).toBe('INVALID_CREDENTIALS');
    expect(err.requestId).toBe('req-123');
    expect(err.friendlyMessage).toContain('Invalid phone number or password');
  });

  it('maps 423 and 429 statuses even with unknown codes', () => {
    expect(mapErrorToFriendlyMessage('UNKNOWN', undefined, 423)).toContain('locked');
    expect(mapErrorToFriendlyMessage('UNKNOWN', undefined, 429)).toContain('Too many');
  });
});

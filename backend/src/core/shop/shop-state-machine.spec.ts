import { ConflictException } from '@nestjs/common';
import { ShopStatus } from '@prisma/client';
import {
  assertCanApprove,
  assertCanEditOrUpload,
  assertCanReactivate,
  assertCanReject,
  assertCanResubmit,
  assertCanSuspend,
  nextStatusAfterDocumentUpload,
} from './shop-state-machine';

describe('Shop state machine', () => {
  it('allows edit/upload in PENDING_DOCUMENTS, PENDING_REVIEW, REJECTED and locks APPROVED/SUSPENDED', () => {
    expect(() => assertCanEditOrUpload(ShopStatus.PENDING_DOCUMENTS)).not.toThrow();
    expect(() => assertCanEditOrUpload(ShopStatus.PENDING_REVIEW)).not.toThrow();
    expect(() => assertCanEditOrUpload(ShopStatus.REJECTED)).not.toThrow();
    expect(() => assertCanEditOrUpload(ShopStatus.APPROVED)).toThrow(ConflictException);
    expect(() => assertCanEditOrUpload(ShopStatus.SUSPENDED)).toThrow(ConflictException);
  });

  it('transitions PENDING_DOCUMENTS -> PENDING_REVIEW only when both docs exist', () => {
    expect(nextStatusAfterDocumentUpload(ShopStatus.PENDING_DOCUMENTS, true)).toBe(
      ShopStatus.PENDING_REVIEW,
    );
    expect(nextStatusAfterDocumentUpload(ShopStatus.PENDING_DOCUMENTS, false)).toBe(
      ShopStatus.PENDING_DOCUMENTS,
    );
    expect(nextStatusAfterDocumentUpload(ShopStatus.REJECTED, true)).toBe(ShopStatus.REJECTED);
  });

  it('allows resubmit only from REJECTED', () => {
    expect(assertCanResubmit(ShopStatus.REJECTED)).toBe(ShopStatus.PENDING_REVIEW);
    expect(() => assertCanResubmit(ShopStatus.PENDING_REVIEW)).toThrow(ConflictException);
    expect(() => assertCanResubmit(ShopStatus.APPROVED)).toThrow(ConflictException);
  });

  it('allows approve and reject only from PENDING_REVIEW', () => {
    expect(assertCanApprove(ShopStatus.PENDING_REVIEW)).toBe(ShopStatus.APPROVED);
    expect(assertCanReject(ShopStatus.PENDING_REVIEW)).toBe(ShopStatus.REJECTED);

    expect(() => assertCanApprove(ShopStatus.PENDING_DOCUMENTS)).toThrow(ConflictException);
    expect(() => assertCanApprove(ShopStatus.REJECTED)).toThrow(ConflictException);
    expect(() => assertCanReject(ShopStatus.APPROVED)).toThrow(ConflictException);
  });

  it('allows suspend only from APPROVED and reactivate only from SUSPENDED', () => {
    expect(assertCanSuspend(ShopStatus.APPROVED)).toBe(ShopStatus.SUSPENDED);
    expect(() => assertCanSuspend(ShopStatus.PENDING_REVIEW)).toThrow(ConflictException);
    expect(() => assertCanSuspend(ShopStatus.REJECTED)).toThrow(ConflictException);
    expect(() => assertCanSuspend(ShopStatus.SUSPENDED)).toThrow(ConflictException);

    expect(assertCanReactivate(ShopStatus.SUSPENDED)).toBe(ShopStatus.APPROVED);
    expect(() => assertCanReactivate(ShopStatus.APPROVED)).toThrow(ConflictException);
    expect(() => assertCanReactivate(ShopStatus.REJECTED)).toThrow(ConflictException);
    expect(() => assertCanReactivate(ShopStatus.PENDING_REVIEW)).toThrow(ConflictException);
  });
});

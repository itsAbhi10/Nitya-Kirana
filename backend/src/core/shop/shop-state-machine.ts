import { ConflictException } from '@nestjs/common';
import { ShopStatus } from '@prisma/client';

const EDITABLE_STATUSES = new Set<ShopStatus>([
  ShopStatus.PENDING_DOCUMENTS,
  ShopStatus.PENDING_REVIEW,
  ShopStatus.REJECTED,
]);

export function assertCanEditOrUpload(status: ShopStatus): void {
  if (!EDITABLE_STATUSES.has(status)) {
    throw new ConflictException({
      code: 'SHOP_LOCKED',
      message: `Shop details and documents cannot be modified while status is ${status}`,
    });
  }
}

export function assertCanResubmit(status: ShopStatus): ShopStatus {
  if (status !== ShopStatus.REJECTED) {
    throw new ConflictException({
      code: 'INVALID_STATE_TRANSITION',
      message: `Cannot resubmit shop from status ${status}`,
    });
  }
  return ShopStatus.PENDING_REVIEW;
}

export function assertCanApprove(status: ShopStatus): ShopStatus {
  if (status !== ShopStatus.PENDING_REVIEW) {
    throw new ConflictException({
      code: 'INVALID_STATE_TRANSITION',
      message: `Cannot approve shop from status ${status}`,
    });
  }
  return ShopStatus.APPROVED;
}

export function assertCanReject(status: ShopStatus): ShopStatus {
  if (status !== ShopStatus.PENDING_REVIEW) {
    throw new ConflictException({
      code: 'INVALID_STATE_TRANSITION',
      message: `Cannot reject shop from status ${status}`,
    });
  }
  return ShopStatus.REJECTED;
}

export function assertCanSuspend(status: ShopStatus): ShopStatus {
  if (status !== ShopStatus.APPROVED) {
    throw new ConflictException({
      code: 'INVALID_STATE_TRANSITION',
      message: `Cannot suspend shop from status ${status}`,
    });
  }
  return ShopStatus.SUSPENDED;
}

export function assertCanReactivate(status: ShopStatus): ShopStatus {
  if (status !== ShopStatus.SUSPENDED) {
    throw new ConflictException({
      code: 'INVALID_STATE_TRANSITION',
      message: `Cannot reactivate shop from status ${status}`,
    });
  }
  return ShopStatus.APPROVED;
}

export function nextStatusAfterDocumentUpload(
  currentStatus: ShopStatus,
  hasBothCurrentDocs: boolean,
): ShopStatus {
  if (currentStatus === ShopStatus.PENDING_DOCUMENTS && hasBothCurrentDocs) {
    return ShopStatus.PENDING_REVIEW;
  }
  return currentStatus;
}

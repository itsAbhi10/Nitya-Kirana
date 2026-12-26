import { UnprocessableEntityException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import { randomBytes } from 'node:crypto';

const SHOPKEEPER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  [OrderStatus.PLACED]: [OrderStatus.ACCEPTED, OrderStatus.REJECTED],
  [OrderStatus.ACCEPTED]: [OrderStatus.PACKED],
  [OrderStatus.PACKED]: [OrderStatus.OUT_FOR_DELIVERY],
  [OrderStatus.OUT_FOR_DELIVERY]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.REJECTED]: [],
  [OrderStatus.CANCELLED]: [],
};

/**
 * Ensures a customer can cancel an order only while it is still PLACED.
 */
export function assertCustomerCanCancel(current: OrderStatus): void {
  if (current !== OrderStatus.PLACED) {
    throw new UnprocessableEntityException({
      code: 'INVALID_ORDER_TRANSITION',
      message: `Cannot cancel order in ${current} status`,
    });
  }
}

/**
 * Validates shopkeeper order status transitions and throws 422 INVALID_ORDER_TRANSITION otherwise.
 */
export function assertShopkeeperOrderTransition(current: OrderStatus, next: OrderStatus): void {
  const allowed = SHOPKEEPER_TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    throw new UnprocessableEntityException({
      code: 'INVALID_ORDER_TRANSITION',
      message: `Cannot transition order from ${current} to ${next}`,
    });
  }
}

/**
 * Generates a human-readable order number (e.g. NK-20261218-A3F9).
 */
export function generateOrderNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = randomBytes(2).toString('hex').toUpperCase();
  return `NK-${y}${m}${d}-${suffix}`;
}

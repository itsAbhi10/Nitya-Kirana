import { UnprocessableEntityException } from '@nestjs/common';
import { OrderStatus } from '@prisma/client';
import {
  assertCustomerCanCancel,
  assertShopkeeperOrderTransition,
  generateOrderNumber,
} from './order-state-machine';

describe('Order state machine', () => {
  it('allows customer cancel only from PLACED', () => {
    expect(() => assertCustomerCanCancel(OrderStatus.PLACED)).not.toThrow();
    for (const status of [
      OrderStatus.ACCEPTED,
      OrderStatus.PACKED,
      OrderStatus.OUT_FOR_DELIVERY,
      OrderStatus.DELIVERED,
      OrderStatus.REJECTED,
      OrderStatus.CANCELLED,
    ]) {
      expect(() => assertCustomerCanCancel(status)).toThrow(UnprocessableEntityException);
    }
  });

  it('allows valid shopkeeper COD transitions', () => {
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.PLACED, OrderStatus.ACCEPTED),
    ).not.toThrow();
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.PLACED, OrderStatus.REJECTED),
    ).not.toThrow();
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.ACCEPTED, OrderStatus.PACKED),
    ).not.toThrow();
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.PACKED, OrderStatus.OUT_FOR_DELIVERY),
    ).not.toThrow();
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED),
    ).not.toThrow();
  });

  it('rejects invalid shopkeeper transitions with UnprocessableEntityException', () => {
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.PLACED, OrderStatus.DELIVERED),
    ).toThrow(UnprocessableEntityException);
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.DELIVERED, OrderStatus.CANCELLED),
    ).toThrow(UnprocessableEntityException);
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.REJECTED, OrderStatus.ACCEPTED),
    ).toThrow(UnprocessableEntityException);
    expect(() =>
      assertShopkeeperOrderTransition(OrderStatus.CANCELLED, OrderStatus.ACCEPTED),
    ).toThrow(UnprocessableEntityException);
  });

  it('generates formatted order numbers', () => {
    const num = generateOrderNumber(new Date('2026-12-18T00:00:00.000Z'));
    expect(num).toMatch(/^NK-20261218-[A-F0-9]{4}$/);
  });
});

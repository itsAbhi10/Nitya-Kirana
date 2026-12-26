export const ROLE_CODES = {
  CUSTOMER: 'CUSTOMER',
  SHOPKEEPER: 'SHOPKEEPER',
  ADMIN: 'ADMIN',
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

export const REQUIRED_ROLE_CODES: readonly RoleCode[] = Object.values(ROLE_CODES);

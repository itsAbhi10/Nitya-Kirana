import { PackSizeUnit } from '@prisma/client';

const UNIT_DISPLAY: Record<PackSizeUnit, string> = {
  G: 'g',
  KG: 'kg',
  ML: 'ml',
  L: 'l',
  PC: 'pc',
  M: 'm',
};

/**
 * Formats a pack size value and unit into a clean human-readable label
 * (for example: "500 g", "1 kg", "12 pc", "1 l", "9 m").
 */
export function formatPackLabel(
  value: number | string | { toString(): string },
  unit: PackSizeUnit,
): string {
  const raw = typeof value === 'number' ? value.toString() : value.toString().trim();
  const num = Number(raw);
  const formattedValue = Number.isFinite(num) ? Number(num.toFixed(3)).toString() : raw;
  return `${formattedValue} ${UNIT_DISPLAY[unit]}`;
}

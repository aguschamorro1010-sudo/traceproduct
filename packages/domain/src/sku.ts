import { ruleViolation } from './errors.js';

const PATTERN = /^[A-Z0-9][A-Z0-9._/-]{1,63}$/;

/** Trims and upper-cases, so "lun-001" and "LUN-001" are the same SKU in a workspace. */
export function normalizeSku(input: string): string {
  const sku = input.trim().toUpperCase();
  if (!PATTERN.test(sku)) {
    throw ruleViolation(
      'invalid_sku',
      'El SKU debe tener entre 2 y 64 caracteres: letras, números, punto, guion, barra o guion bajo.',
      { value: input },
    );
  }
  return sku;
}

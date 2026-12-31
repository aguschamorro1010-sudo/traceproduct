import { ruleViolation } from './errors.js';

const SCALE = 3;
const UNIT = 10 ** SCALE;
const PATTERN = /^\d{1,3}(?:\.\d{1,3})?$/;

/**
 * Percentages are held as integer thousandths so that sums are exact:
 * 33.333 + 33.333 + 33.334 is 100, with no floating point error.
 */
export class Percentage {
  static readonly HUNDRED = new Percentage(100 * UNIT);
  private constructor(readonly thousandths: number) {}

  static isValid(input: string): boolean {
    if (!PATTERN.test(input)) return false;
    const value = Percentage.toThousandths(input);
    return value > 0 && value <= 100 * UNIT;
  }

  static parse(input: string): Percentage {
    if (!Percentage.isValid(input)) {
      throw ruleViolation(
        'invalid_percentage',
        'El porcentaje debe ser mayor que 0, como máximo 100 y tener hasta 3 decimales.',
        { value: input },
      );
    }
    return new Percentage(Percentage.toThousandths(input));
  }

  static sum(values: readonly Percentage[]): Percentage {
    return new Percentage(values.reduce((total, value) => total + value.thousandths, 0));
  }

  equals(other: Percentage): boolean {
    return this.thousandths === other.thousandths;
  }

  /** Canonical decimal text without trailing zeros: "80", "33.333". */
  toString(): string {
    const whole = Math.floor(this.thousandths / UNIT);
    const fraction = String(this.thousandths % UNIT)
      .padStart(SCALE, '0')
      .replace(/0+$/, '');
    return fraction ? `${whole}.${fraction}` : String(whole);
  }

  private static toThousandths(input: string): number {
    const [whole = '0', fraction = ''] = input.split('.');
    return Number(whole) * UNIT + Number(fraction.padEnd(SCALE, '0'));
  }
}

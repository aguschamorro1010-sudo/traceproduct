import { countryCodes } from '@traceproduct/domain';

const dateTime = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });
const date = new Intl.DateTimeFormat('es', { dateStyle: 'medium' });
const time = new Intl.DateTimeFormat('es', { timeStyle: 'medium' });
const number = new Intl.NumberFormat('es');

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => date.format(new Date(iso));
export const formatTime = (value: string | Date) => time.format(new Date(value));
export const formatNumber = (value: number) => number.format(value);
export const formatDuration = (ms: number | null) =>
  ms === null
    ? 'Sin datos'
    : ms < 1000
      ? `${Math.round(ms)} ms`
      : `${number.format(Math.round(ms / 100) / 10)} s`;

const names = new Map<string, Intl.DisplayNames>();
export function countryName(code: string, locale = 'es'): string {
  let display = names.get(locale);
  if (!display) names.set(locale, (display = new Intl.DisplayNames(locale, { type: 'region' })));
  return display.of(code) ?? code;
}

export const countryOptions = countryCodes
  .map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'es'));

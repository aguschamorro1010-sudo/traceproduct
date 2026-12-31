/** One JSON object per line. Callers pass identifiers and counts, never personal data. */
export function log(service: string, event: string, fields: Record<string, unknown> = {}): void {
  process.stdout.write(
    `${JSON.stringify({ time: new Date().toISOString(), service, event, ...fields })}\n`,
  );
}

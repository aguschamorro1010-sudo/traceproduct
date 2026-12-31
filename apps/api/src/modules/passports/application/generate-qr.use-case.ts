import { notFound, ruleViolation } from '@traceproduct/domain';
import type { PassportRepository } from '../domain/passport.repository.js';
import type { QrRenderer } from '../domain/qr-renderer.js';
import { publicPassportUrl } from './passport-presenter.js';

/** The code holds the permanent address, so printed labels follow new publications. */
export const qrTarget = (webUrl: string, reference: string): string =>
  `${publicPassportUrl(webUrl, reference)}?s=qr`;

export class GenerateQr {
  constructor(
    private readonly passports: PassportRepository,
    private readonly renderer: QrRenderer,
    private readonly webUrl: string,
  ) {}

  async execute(workspaceId: string, id: string, format: 'svg' | 'png') {
    const passport = await this.passports.find(workspaceId, id);
    if (!passport) throw notFound('passport');
    if (!passport.published) {
      throw ruleViolation('not_published', 'Publica el pasaporte antes de generar su QR.');
    }
    return {
      fileName: `${passport.reference}.${format}`,
      type: format === 'svg' ? 'image/svg+xml' : 'image/png',
      content: await this.renderer.render(qrTarget(this.webUrl, passport.reference), format),
    };
  }
}

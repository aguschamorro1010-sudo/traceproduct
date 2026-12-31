import QRCode from 'qrcode';
import type { QrRenderer } from '../domain/qr-renderer.js';

export class QrCodeRenderer implements QrRenderer {
  async render(text: string, format: 'svg' | 'png'): Promise<Buffer> {
    // Level Q survives moderate wear on a garment label; margin 4 is the standard quiet zone.
    const options = { errorCorrectionLevel: 'Q', margin: 4 } as const;
    return format === 'svg'
      ? Buffer.from(await QRCode.toString(text, { ...options, type: 'svg' }))
      : QRCode.toBuffer(text, { ...options, width: 1024 });
  }
}

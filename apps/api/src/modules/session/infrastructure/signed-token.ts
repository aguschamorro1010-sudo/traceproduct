import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_SECONDS = 8 * 60 * 60;

/** `memberId.expiry.signature`, with HMAC-SHA256. */
export class SignedToken {
  constructor(private readonly secret: string) {}

  issue(memberId: string, now = Date.now()): string {
    const payload = `${memberId}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
    return `${payload}.${this.sign(payload).toString('base64url')}`;
  }

  verify(token: string, now = Date.now()): string | null {
    const [memberId, expiry, signature, ...rest] = token.split('.');
    if (!memberId || !expiry || !signature || rest.length > 0) return null;
    const expected = this.sign(`${memberId}.${expiry}`);
    const received = Buffer.from(signature, 'base64url');
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
    return Number(expiry) * 1000 > now ? memberId : null;
  }

  private sign(payload: string): Buffer {
    return createHmac('sha256', this.secret).update(payload).digest();
  }
}

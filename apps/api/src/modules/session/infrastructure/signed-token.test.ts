import { describe, expect, it } from 'vitest';
import { SESSION_SECONDS, SignedToken } from './signed-token.js';

describe('SignedToken', () => {
  const tokens = new SignedToken('a'.repeat(32));

  it('accepts its own tokens until they expire', () => {
    const token = tokens.issue('member', 0);
    expect(tokens.verify(token, 1000)).toBe('member');
    expect(tokens.verify(token, SESSION_SECONDS * 1000)).toBeNull();
  });

  it('rejects tampered tokens and other secrets', () => {
    const [, expiry, signature] = tokens.issue('member').split('.');
    expect(tokens.verify(`other.${expiry}.${signature}`)).toBeNull();
    expect(tokens.verify(`member.${Number(expiry) + 1}.${signature}`)).toBeNull();
    expect(tokens.verify(new SignedToken('b'.repeat(32)).issue('member'))).toBeNull();
    expect(tokens.verify('')).toBeNull();
  });
});

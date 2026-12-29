import crypto from 'crypto';

const KEY_LENGTH = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }

  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  const derived = crypto.scryptSync(password, salt, KEY_LENGTH);
  const original = Buffer.from(originalHex, 'hex');

  if (derived.length !== original.length) {
    return false;
  }

  return crypto.timingSafeEqual(derived, original);
}

export function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET || 'fallback-dev-only-secret-change-me';
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

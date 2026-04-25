import jwt, { type SignOptions, type JwtPayload } from 'jsonwebtoken';

function getSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    // Fail fast in production; in test/dev allow a fallback only when explicitly set.
    if (process.env.NODE_ENV === 'production') {
      throw new Error('[jwt] JWT_SECRET env var is required in production');
    }
    // In dev/test, throw too — callers must set this before importing.
    throw new Error('[jwt] JWT_SECRET env var is required');
  }
  return secret;
}

const ALG = 'HS256' as const;
const EXPIRES_IN: SignOptions['expiresIn'] = '7d';

export interface SessionPayload extends JwtPayload {
  sub: string; // userId
}

export function signSession(userId: string): string {
  return jwt.sign({ sub: userId }, getSecret(), { algorithm: ALG, expiresIn: EXPIRES_IN });
}

export function verifySession(token: string): SessionPayload {
  const decoded = jwt.verify(token, getSecret(), { algorithms: [ALG] });
  if (typeof decoded === 'string' || !decoded.sub) {
    throw new Error('Invalid session payload');
  }
  return decoded as SessionPayload;
}

export const COOKIE_NAME = 'wt_session';
export const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  };
}

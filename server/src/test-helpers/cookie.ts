import { signSession, COOKIE_NAME } from '../lib/jwt';

/**
 * Returns a Set-Cookie string suitable for supertest `.set('Cookie', [signTestCookie(id)])`.
 * Uses the same `signSession` helper as production auth so the JWT is valid.
 */
export function signTestCookie(userId: string): string {
  return `${COOKIE_NAME}=${signSession(userId)}; Path=/; HttpOnly`;
}

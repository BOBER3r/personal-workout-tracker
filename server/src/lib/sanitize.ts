import type { User } from '@prisma/client';

export type PublicUser = { id: string; email: string; createdAt: string };

export function toPublicUser(u: User): PublicUser {
  return { id: u.id, email: u.email, createdAt: u.createdAt.toISOString() };
}

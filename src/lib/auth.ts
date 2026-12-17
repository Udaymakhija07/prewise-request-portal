import type { NextRequest } from 'next/server';
import { getStore } from './store';
import type { User } from './types';

export const USER_COOKIE = 'prewise_actor_id';

/**
 * Resolves the active user from:
 * 1. `x-user-id` request header (explicit API calls / automated tests / RBAC verification)
 * 2. `prewise_actor_id` cookie (browser session from the role switcher)
 * 3. Default Creator user (`usr-creator-1`) when unauthenticated in local demo mode.
 */
export async function resolveActor(req: NextRequest): Promise<{ actor: User | null; invalidHeaderId?: string }> {
  const store = getStore();
  const headerId = req.headers.get('x-user-id')?.trim();
  if (headerId) {
    const user = await store.findUserById(headerId);
    return user ? { actor: user } : { actor: null, invalidHeaderId: headerId };
  }

  const cookieId = req.cookies.get(USER_COOKIE)?.value?.trim();
  if (cookieId) {
    const user = await store.findUserById(cookieId);
    if (user) return { actor: user };
  }

  const users = await store.listUsers();
  return { actor: users[0] ?? null };
}

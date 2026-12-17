import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { resolveActor, USER_COOKIE } from '@/lib/auth';
import { handleApiError, jsonError, parseJsonBody } from '@/lib/http';
import { getStore } from '@/lib/store';

const SwitchSchema = z.object({
  userId: z.string().trim().min(1, 'userId is required.'),
});

export async function GET(req: NextRequest) {
  try {
    const store = getStore();
    const { actor, invalidHeaderId } = await resolveActor(req);
    if (invalidHeaderId) {
      return jsonError(401, 'UNKNOWN_USER', `No user exists for x-user-id "${invalidHeaderId}".`);
    }
    const users = await store.listUsers();
    return NextResponse.json({ actor, users, storageMode: store.mode });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = SwitchSchema.parse(await parseJsonBody(req));
    const store = getStore();
    const user = await store.findUserById(body.userId);
    if (!user) {
      return jsonError(404, 'USER_NOT_FOUND', `User "${body.userId}" does not exist.`);
    }
    const res = NextResponse.json({ actor: user });
    res.cookies.set(USER_COOKIE, user.id, {
      path: '/',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}

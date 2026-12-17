import { NextResponse, type NextRequest } from 'next/server';
import { ZodError } from 'zod';
import { resolveActor } from './auth';
import { ServiceError } from './request-service';
import type { User } from './types';

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: Record<string, unknown>,
) {
  return NextResponse.json(
    { error: { code, message, ...(details ? { details } : {}) } },
    { status },
  );
}

export async function parseJsonBody(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ServiceError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
  }
}

export async function requireActor(req: NextRequest): Promise<User> {
  const { actor, invalidHeaderId } = await resolveActor(req);
  if (invalidHeaderId) {
    throw new ServiceError(401, 'UNKNOWN_USER', `No user exists for x-user-id "${invalidHeaderId}".`);
  }
  if (!actor) {
    throw new ServiceError(401, 'UNAUTHENTICATED', 'No active user session found.');
  }
  return actor;
}

export function handleApiError(err: unknown) {
  if (err instanceof ServiceError) {
    return jsonError(err.httpStatus, err.code, err.message, err.details);
  }
  if (err instanceof ZodError) {
    return jsonError(400, 'VALIDATION_ERROR', 'Input payload validation failed.', {
      issues: err.issues.map((i) => ({
        path: i.path.join('.') || '(root)',
        message: i.message,
      })),
    });
  }
  const message = err instanceof Error ? err.message : 'Unexpected internal error.';
  return jsonError(500, 'INTERNAL_ERROR', message);
}

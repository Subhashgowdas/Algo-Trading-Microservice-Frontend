import { ApiError, type ApiProblem } from '@algotrade/domain/problem';
import type { z } from 'zod';

/** What a Server Action returns to its form: success, or a message and field errors to show. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: string;
      code?: string;
      fieldErrors?: Record<string, string>;
      retryAfterSeconds?: number;
      /** Sign-in: wrong passwords left before the account locks. */
      attemptsLeft?: number;
      requestId?: string;
    };

export function ok(): ActionResult;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function invalid(error: z.ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, error: 'Please fix the highlighted fields.', fieldErrors };
}

export function failed(
  error: unknown,
  messages: Partial<Record<string, string>> = {},
): ActionResult<never> {
  if (error instanceof ApiError) {
    const p: ApiProblem = error.problem;
    return {
      ok: false,
      error: messages[p.code] ?? p.detail,
      code: p.code,
      fieldErrors: p.errors,
      retryAfterSeconds: p.retryAfterSeconds,
      attemptsLeft: p.attemptsLeft,
      requestId: p.requestId,
    };
  }
  console.error('Server action failed', error);
  return { ok: false, error: 'Something went wrong. Please try again.' };
}

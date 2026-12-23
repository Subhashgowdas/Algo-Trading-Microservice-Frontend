import { describe, expect, it } from 'vitest';

import { ApiError, ProblemCode, toProblem } from './problem';

describe('toProblem', () => {
  it('reads the backend problem+json', () => {
    const problem = toProblem(429, {
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      detail: 'Too many failed attempts. Try again later.',
      requestId: 'abc-123',
      retryAfterSeconds: 90,
    });
    expect(problem).toMatchObject({
      status: 429,
      code: 'TOO_MANY_REQUESTS',
      detail: 'Too many failed attempts. Try again later.',
      requestId: 'abc-123',
      retryAfterSeconds: 90,
    });
  });

  it('turns a non-JSON gateway error into a usable problem', () => {
    expect(toProblem(502, '<html>Bad gateway</html>')).toMatchObject({
      status: 502,
      code: ProblemCode.InternalError,
      detail: 'The service is temporarily unavailable. Please try again shortly.',
    });
  });

  it('uses message when detail is missing and maps status to a code', () => {
    expect(toProblem(401, { message: 'Session ended' })).toMatchObject({
      code: ProblemCode.AuthenticationRequired,
      detail: 'Session ended',
    });
    expect(toProblem(0, null).code).toBe(ProblemCode.NetworkError);
  });

  it('keeps only string field errors', () => {
    expect(toProblem(400, { errors: { email: 'Invalid email format' } }).errors).toEqual({
      email: 'Invalid email format',
    });
    expect(toProblem(400, { errors: { email: 1 } }).errors).toBeUndefined();
  });

  it('reads the security starter field errors and the sign-in attempts left', () => {
    expect(toProblem(400, { fieldErrors: { acceptTerms: 'Accept the Terms' } }).errors).toEqual({
      acceptTerms: 'Accept the Terms',
    });
    expect(toProblem(401, { code: 'INVALID_CREDENTIALS', attemptsLeft: 2 }).attemptsLeft).toBe(2);
    expect(toProblem(401, { code: 'INVALID_CREDENTIALS' }).attemptsLeft).toBeUndefined();
  });
});

describe('ApiError', () => {
  it('exposes status and code', () => {
    const error = new ApiError(toProblem(404, { code: 'NOT_FOUND', detail: 'No such order' }));
    expect(error.status).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.message).toBe('No such order');
  });
});

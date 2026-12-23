/**
 * The backend's error format (RFC 9457 problem+json, extended by algotrade-security-starter):
 * `code` is the stable machine-readable reason; `detail` is safe to show; `requestId` ties the
 * error to the service log line.
 */
export interface ApiProblem {
  status: number;
  code: string;
  detail: string;
  requestId?: string | undefined;
  retryAfterSeconds?: number | undefined;
  /** Field errors from bean validation, when the backend sends them. */
  errors?: Record<string, string> | undefined;
  brokerCode?: string | undefined;
  /** Sign-in: wrong passwords left before the account locks (sent from the third failure). */
  attemptsLeft?: number | undefined;
}

/**
 * Codes the UI treats specially. Unknown codes still work: their `detail` is shown.
 * Each value must be the exact `code` the backend sends (auth-service GlobalExceptionHandler,
 * broker-service, algotrade-security-starter CommonExceptionHandler). A misspelt value fails
 * silently: the mapped message is never used.
 */
export const ProblemCode = {
  AuthenticationRequired: 'AUTHENTICATION_REQUIRED',
  InvalidToken: 'INVALID_TOKEN',
  InvalidCredentials: 'INVALID_CREDENTIALS',
  InvalidRefreshToken: 'INVALID_REFRESH_TOKEN',
  TooManyRequests: 'TOO_MANY_REQUESTS',
  EmailAlreadyRegistered: 'EMAIL_ALREADY_REGISTERED',
  InvalidCode: 'INVALID_CODE',
  WeakPassword: 'WEAK_PASSWORD',
  PasswordReused: 'PASSWORD_REUSED',
  AccountLocked: 'ACCOUNT_LOCKED',
  ChallengeExpired: 'CHALLENGE_EXPIRED',
  RegistrationExpired: 'REGISTRATION_EXPIRED',
  ResetExpired: 'RESET_EXPIRED',
  TwoFactorRequired: 'TWO_FACTOR_REQUIRED',
  EmailUnavailable: 'EMAIL_UNAVAILABLE',
  ValidationFailed: 'VALIDATION_FAILED',
  AccessDenied: 'ACCESS_DENIED',
  SessionExpired: 'SESSION_EXPIRED',
  BrokerLoginStateInvalid: 'BROKER_LOGIN_STATE_INVALID',
  BrokerUnavailable: 'BROKER_UNAVAILABLE',
  NotFound: 'NOT_FOUND',
  NetworkError: 'NETWORK_ERROR',
  InternalError: 'INTERNAL_ERROR',
} as const;

const GENERIC = 'Something went wrong. Please try again.';

/**
 * Reads any error response body into an {@link ApiProblem}. Never throws: a body that is not
 * problem+json (a proxy's HTML page, an empty 502) still becomes a usable problem.
 */
export function toProblem(status: number, body: unknown): ApiProblem {
  const b = isRecord(body) ? body : {};
  const code = str(b.code) ?? codeForStatus(status);
  const detail = str(b.detail) ?? str(b.message) ?? defaultDetail(status);
  return {
    status,
    code,
    detail,
    requestId: str(b.requestId),
    retryAfterSeconds: typeof b.retryAfterSeconds === 'number' ? b.retryAfterSeconds : undefined,
    // algotrade-security-starter sends "fieldErrors"; "errors" is the older name.
    errors: isStringRecord(b.fieldErrors)
      ? b.fieldErrors
      : isStringRecord(b.errors)
        ? b.errors
        : undefined,
    brokerCode: str(b.brokerCode),
    attemptsLeft: typeof b.attemptsLeft === 'number' ? b.attemptsLeft : undefined,
  };
}

export function isApiProblem(value: unknown): value is ApiProblem {
  return isRecord(value) && typeof value.status === 'number' && typeof value.code === 'string';
}

/** Error thrown by API clients; carries the problem for the UI. */
export class ApiError extends Error {
  readonly problem: ApiProblem;

  constructor(problem: ApiProblem) {
    super(problem.detail);
    this.name = 'ApiError';
    this.problem = problem;
  }

  get status() {
    return this.problem.status;
  }

  get code() {
    return this.problem.code;
  }
}

function codeForStatus(status: number): string {
  if (status === 0) return ProblemCode.NetworkError;
  if (status === 401) return ProblemCode.AuthenticationRequired;
  if (status === 403) return ProblemCode.AccessDenied;
  if (status === 404) return ProblemCode.NotFound;
  if (status === 429) return ProblemCode.TooManyRequests;
  if (status >= 500) return ProblemCode.InternalError;
  return ProblemCode.ValidationFailed;
}

function defaultDetail(status: number): string {
  if (status === 0) return 'Cannot reach the server. Check your connection and try again.';
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
  if (status === 502 || status === 503 || status === 504)
    return 'The service is temporarily unavailable. Please try again shortly.';
  return GENERIC;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((v) => typeof v === 'string');
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

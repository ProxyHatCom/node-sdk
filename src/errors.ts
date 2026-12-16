export class ProxyHatError extends Error {
  message: string;
  statusCode: number | null;
  errors: unknown;
  /**
   * Machine-readable business error code, e.g. `ISP_DISCONTINUED` or
   * `TRAFFIC_PURCHASE_BLOCKED` from `POST /payments` (`{success:false, code, message}`).
   * `null` when the API sent none.
   */
  code: string | null = null;
  /**
   * True on the 403 "2FA verification required" response. Retry the same call
   * with `twofa_code` set.
   */
  requires_2fa = false;
  /** Parsed JSON response body, when there was one. */
  body: unknown = null;

  constructor(
    message: string,
    statusCode: number | null = null,
    errors: unknown = null,
  ) {
    super(message);
    this.name = "ProxyHatError";
    this.message = message;
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export class AuthenticationError extends ProxyHatError {
  constructor(message = "Unauthorized", errors: unknown = null) {
    super(message, 401, errors);
    this.name = "AuthenticationError";
  }
}

export class PermissionError extends ProxyHatError {
  constructor(message = "Forbidden", errors: unknown = null) {
    super(message, 403, errors);
    this.name = "PermissionError";
  }
}

export class NotFoundError extends ProxyHatError {
  constructor(message = "Not Found", errors: unknown = null) {
    super(message, 404, errors);
    this.name = "NotFoundError";
  }
}

export class GoneError extends ProxyHatError {
  constructor(message = "Gone", errors: unknown = null) {
    super(message, 410, errors);
    this.name = "GoneError";
  }
}

export class ValidationError extends ProxyHatError {
  constructor(message = "Validation Error", errors: unknown = null) {
    super(message, 422, errors);
    this.name = "ValidationError";
  }
}

export class RateLimitError extends ProxyHatError {
  retryAfter: number | null;

  constructor(
    message = "Rate Limited",
    errors: unknown = null,
    retryAfter: number | null = null,
  ) {
    super(message, 429, errors);
    this.name = "RateLimitError";
    this.retryAfter = retryAfter;
  }
}

export class APIError extends ProxyHatError {
  constructor(
    message = "API Error",
    statusCode = 500,
    errors: unknown = null,
  ) {
    super(message, statusCode, errors);
    this.name = "APIError";
  }
}

/** Alias of {@link PermissionError} (HTTP 403), named after the status. */
export const ForbiddenError = PermissionError;
export type ForbiddenError = PermissionError;

/**
 * The request did not complete within the client `timeout` (it was aborted).
 * Safe-to-retry methods are retried first; this is thrown once retries are spent.
 */
export class TimeoutError extends ProxyHatError {
  constructor(message = "Request timed out") {
    super(message, null, null);
    this.name = "TimeoutError";
  }
}

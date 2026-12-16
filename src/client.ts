import {
  ProxyHatError,
  AuthenticationError,
  PermissionError,
  NotFoundError,
  GoneError,
  ValidationError,
  RateLimitError,
  APIError,
  TimeoutError,
} from "./errors.js";
import {
  AuthResource,
  SubUsersResource,
  SubUserGroupsResource,
  LocationsResource,
  AnalyticsResource,
  ProxyPresetsResource,
  ProxyDescriptorsResource,
  ConnectionsResource,
  ProxyTestsResource,
  ProfileResource,
  CouponsResource,
  PlansResource,
  PaymentsResource,
  IspProxiesResource,
  IspStoreResource,
  IspSubscriptionsResource,
  SubscriptionResource,
  ToolsResource,
  ResellerResource,
} from "./resources/index.js";
import { buildConnectionUrl, type ConnectionTargeting, type ProxyProtocol } from "./connection.js";

const DEFAULT_BASE_URL = "https://api.proxyhat.com/v1";
const DEFAULT_TIMEOUT = 30000;
const DEFAULT_RETRIES = 2;
const DEFAULT_RETRY_BASE_DELAY_MS = 500;
const MAX_BACKOFF_MS = 8000;
/** A Retry-After longer than this is not waited out: the error is thrown at once. */
const MAX_RETRY_AFTER_S = 60;

// Injected from package.json at build time (tsup `define`, vitest `define`).
declare const __SDK_VERSION__: string | undefined;
/** SDK version, taken from package.json. */
export const VERSION: string =
  typeof __SDK_VERSION__ !== "undefined" ? __SDK_VERSION__ : "0.0.0-dev";
const USER_AGENT = `proxyhat-node/${VERSION}`;

/** Methods that are safe to repeat after a 5xx or a dropped connection. */
const IDEMPOTENT_METHODS = new Set(["GET", "PUT", "DELETE"]);
/** 5xx statuses that are retried (idempotent methods only). */
const RETRYABLE_5XX = new Set([502, 503, 504]);

export interface ProxyHatOptions {
  apiKey?: string;
  baseUrl?: string;
  /** Per-request timeout in milliseconds (default 30000). */
  timeout?: number;
  /**
   * Retries after the first attempt (default 2, 0 disables). 429 is retried on
   * any method (honouring Retry-After); 502/503/504 and connection errors only
   * on GET/PUT/DELETE, never POST/PATCH.
   */
  retries?: number;
  /** Base of the exponential backoff in ms (default 500). Retry-After wins when present. */
  retryBaseDelayMs?: number;
}

export interface RequestOptions {
  json?: Record<string, unknown>;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
}

/** Release the connection of a response we are not going to read (HTML 502s etc.). */
async function discard(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    /* ignore */
  }
}

/**
 * Why a sub-user cannot authenticate right now, or null when it can.
 * traffic_limit 0 means CUT OFF (no traffic), not unlimited.
 */
function unusableReason(s: {
  suspended_at?: string | null;
  lifecycle_status?: string | null;
  provisioning?: boolean;
  is_traffic_limited?: boolean;
  traffic_limit: number;
  used_traffic: number;
}): string | null {
  if (s.suspended_at) return "it is suspended";
  if (s.provisioning) return "it is still provisioning";
  if ((s.lifecycle_status ?? "active").toLowerCase() !== "active") {
    return `it is not active (${s.lifecycle_status})`;
  }
  if (s.is_traffic_limited === false) return null;
  if (!(s.traffic_limit > 0)) return "its traffic limit is 0 (cut off)";
  if (s.used_traffic >= s.traffic_limit) return "its traffic is exhausted";
  return null;
}

export class ProxyHat {
  private apiKey: string | undefined;
  private baseUrl: string;
  private timeout: number;
  private retries: number;
  private retryBaseDelayMs: number;

  readonly auth: AuthResource;
  readonly sub_users: SubUsersResource;
  readonly sub_user_groups: SubUserGroupsResource;
  readonly locations: LocationsResource;
  readonly analytics: AnalyticsResource;
  readonly proxy_presets: ProxyPresetsResource;
  readonly proxy_descriptors: ProxyDescriptorsResource;
  readonly connections: ConnectionsResource;
  readonly proxy_tests: ProxyTestsResource;
  readonly profile: ProfileResource;
  readonly coupons: CouponsResource;
  readonly plans: PlansResource;
  readonly payments: PaymentsResource;
  readonly isp_proxies: IspProxiesResource;
  readonly isp_store: IspStoreResource;
  readonly isp_subscriptions: IspSubscriptionsResource;
  readonly subscription: SubscriptionResource;
  readonly tools: ToolsResource;
  readonly reseller: ResellerResource;

  constructor(options: ProxyHatOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT;
    this.retries = Math.max(0, Math.floor(options.retries ?? DEFAULT_RETRIES));
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;

    this.auth = new AuthResource(this);
    this.sub_users = new SubUsersResource(this);
    this.sub_user_groups = new SubUserGroupsResource(this);
    this.locations = new LocationsResource(this);
    this.analytics = new AnalyticsResource(this);
    this.proxy_presets = new ProxyPresetsResource(this);
    this.proxy_descriptors = new ProxyDescriptorsResource(this);
    this.connections = new ConnectionsResource(this);
    this.proxy_tests = new ProxyTestsResource(this);
    this.profile = new ProfileResource(this);
    this.coupons = new CouponsResource(this);
    this.plans = new PlansResource(this);
    this.payments = new PaymentsResource(this);
    this.isp_proxies = new IspProxiesResource(this);
    this.isp_store = new IspStoreResource(this);
    this.isp_subscriptions = new IspSubscriptionsResource(this);
    this.subscription = new SubscriptionResource(this);
    this.tools = new ToolsResource(this);
    this.reseller = new ResellerResource(this);
  }

  /**
   * Get a ready-to-use residential proxy connection URL — the fast path from an
   * API key to actually using proxies. Looks up your sub-users, picks an active
   * one with remaining traffic (or the one named by `subUser`), and builds the
   * gateway URL locally with your targeting.
   *
   * ```ts
   * const proxy = new ProxyHat({ apiKey });
   * const url = await proxy.connectionUrl({ country: "us" });
   * // → http://<user>-country-us:<pass>@gate.proxyhat.com:8080
   * ```
   */
  async connectionUrl(
    options: ConnectionTargeting & { subUser?: string; protocol?: ProxyProtocol } = {},
  ): Promise<string> {
    const { subUser, ...targeting } = options;
    const list = await this.sub_users.list();
    const want = subUser?.trim();
    // Only an active, registered sub-user authenticates. traffic_limit 0 means
    // the sub-user is CUT OFF (no traffic), not unlimited.
    let chosen: (typeof list)[number] | undefined;
    if (want) {
      chosen = list.find((s) => s.uuid === want || s.name === want);
      if (!chosen) {
        throw new ProxyHatError(`No sub-user matched "${want}".`);
      }
      const reason = unusableReason(chosen);
      if (reason) {
        throw new ProxyHatError(`Sub-user "${want}" cannot be used: ${reason}.`);
      }
    } else {
      chosen = list.find((s) => unusableReason(s) === null);
    }

    if (!chosen?.proxy_username || !chosen?.proxy_password) {
      throw new ProxyHatError(
        want
          ? `Sub-user "${want}" has no proxy credentials.`
          : "No usable sub-user found (all suspended, cut off or out of traffic). Create one, top up, or pass { subUser }.",
      );
    }
    return buildConnectionUrl({
      username: chosen.proxy_username,
      password: chosen.proxy_password,
      ...targeting,
    });
  }

  private buildHeaders(extra?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      "User-Agent": USER_AGENT,
      Accept: "application/json",
    };
    if (this.apiKey) {
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }
    return { ...headers, ...extra };
  }

  private buildUrl(path: string, params?: Record<string, unknown>): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null) continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private static parseRetryAfter(headers: Headers): number | null {
    const raw = headers.get("retry-after");
    if (!raw) return null;
    if (/^\s*\d+\s*$/.test(raw)) return Math.max(0, parseInt(raw, 10));
    const date = Date.parse(raw);
    if (!isNaN(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
    return null;
  }

  private static raiseForStatus(
    statusCode: number,
    body: unknown,
    headers: Headers,
  ): void {
    if (statusCode >= 200 && statusCode < 300) {
      return;
    }

    let message = "";
    let errors: unknown = null;
    let code: string | null = null;
    let requires2fa = false;

    if (body && typeof body === "object") {
      const b = body as Record<string, unknown>;
      message = (b.description as string) || (b.message as string) || "";
      errors = b.errors ?? null;
      if (typeof b.code === "string") code = b.code;
      requires2fa = b.requires_2fa === true;
    }

    if (!message) {
      message = `HTTP ${statusCode}`;
    }

    let err: ProxyHatError;
    switch (statusCode) {
      case 401:
        err = new AuthenticationError(message, errors);
        break;
      case 403:
        err = new PermissionError(message, errors);
        break;
      case 404:
        err = new NotFoundError(message, errors);
        break;
      case 410:
        err = new GoneError(message, errors);
        break;
      case 422:
        err = new ValidationError(message, errors);
        break;
      case 429:
        err = new RateLimitError(message, errors, ProxyHat.parseRetryAfter(headers));
        break;
      default:
        err = new APIError(message, statusCode, errors);
    }
    err.code = code;
    err.requires_2fa = requires2fa;
    err.body = body;
    throw err;
  }

  /**
   * Unwrap the `{payload}` envelope. Some endpoints answer `{data: ...}`; the
   * analytics endpoints answer flat `{labels, data}` and are returned as is.
   */
  private static extractPayload(body: unknown): unknown {
    if (body && typeof body === "object") {
      const b = body as Record<string, unknown>;
      if ("payload" in b) return b.payload;
      if ("data" in b && !("labels" in b)) return b.data;
    }
    return body;
  }

  /** An abort from our own timeout becomes a TimeoutError; others pass through. */
  private wrapTransport(err: unknown, controller: AbortController): unknown {
    if (controller.signal.aborted) {
      return new TimeoutError(`Request timed out after ${this.timeout}ms`);
    }
    return err;
  }

  private backoffMs(attempt: number, retryAfterSeconds: number | null): number {
    if (retryAfterSeconds !== null) return retryAfterSeconds * 1000;
    return Math.min(this.retryBaseDelayMs * 2 ** attempt, MAX_BACKOFF_MS);
  }

  /**
   * One HTTP exchange with the retry policy applied. Returns the final
   * Response (2xx) or throws the mapped error.
   */
  private async execute(
    method: string,
    path: string,
    options: RequestOptions | undefined,
    wantBody: boolean,
  ): Promise<{ response: Response; body: unknown }> {
    const verb = method.toUpperCase();
    const idempotent = IDEMPOTENT_METHODS.has(verb);
    const url = this.buildUrl(path, options?.params);
    const headers = this.buildHeaders({
      ...(options?.json ? { "Content-Type": "application/json" } : {}),
      ...options?.headers,
    });
    const payload = options?.json ? JSON.stringify(options.json) : undefined;

    for (let attempt = 0; ; attempt++) {
      const canRetry = attempt < this.retries;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      try {
        let response: Response;
        try {
          response = await fetch(url, {
            method: verb,
            headers,
            signal: controller.signal,
            body: payload,
          });
        } catch (err) {
          if (canRetry && idempotent) {
            await sleep(this.backoffMs(attempt, null));
            continue;
          }
          throw this.wrapTransport(err, controller);
        }

        const ok = response.status >= 200 && response.status < 300;
        const contentType = response.headers.get("content-type") ?? "";
        let body: unknown = {};
        if ((wantBody || !ok) && contentType.includes("application/json")) {
          try {
            body = await response.json();
          } catch (err) {
            if (!ok) {
              body = {}; // the status code carries the error
            } else if (err instanceof SyntaxError) {
              throw new APIError(
                `Invalid JSON in a ${response.status} response body`,
                response.status,
              );
            } else if (canRetry && idempotent) {
              // Transport failure or timeout while reading a 2xx body.
              await sleep(this.backoffMs(attempt, null));
              continue;
            } else {
              throw this.wrapTransport(err, controller);
            }
          }
        }

        if (!ok && canRetry) {
          const retryAfter = ProxyHat.parseRetryAfter(response.headers);
          // A server asking us to wait longer than a minute: do not sleep it
          // out, surface the error (RateLimitError carries retryAfter).
          const tooLong = retryAfter !== null && retryAfter > MAX_RETRY_AFTER_S;
          if (response.status === 429 && !tooLong) {
            await discard(response);
            await sleep(this.backoffMs(attempt, retryAfter));
            continue;
          }
          if (idempotent && !tooLong && RETRYABLE_5XX.has(response.status)) {
            await discard(response);
            await sleep(this.backoffMs(attempt, retryAfter));
            continue;
          }
        }

        // Release the connection when we did not read the body (non-JSON
        // error page, or a 2xx that is not JSON). Raw downloads keep theirs.
        if ((wantBody || !ok) && !contentType.includes("application/json")) {
          await discard(response);
        }

        ProxyHat.raiseForStatus(response.status, body, response.headers);
        return { response, body };
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Perform a request and return the unwrapped `payload` (or `data`). */
  async request(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<unknown> {
    const { body } = await this.execute(method, path, options, true);
    return ProxyHat.extractPayload(body);
  }

  /** Perform a request and return the full parsed JSON body (flat responses). */
  async requestBody(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<Record<string, unknown>> {
    const { body } = await this.execute(method, path, options, true);
    return (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  }

  /** Perform a request and return the raw Response (file downloads). */
  async requestRaw(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<Response> {
    const { response } = await this.execute(method, path, options, false);
    return response;
  }
}

function sleep(ms: number): Promise<void> {
  return ms <= 0 ? Promise.resolve() : new Promise((r) => setTimeout(r, ms));
}

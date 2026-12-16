/**
 * ProxyHat residential/mobile gateway connection helpers.
 *
 * The API (sub-users, analytics, …) manages your account; these helpers turn a
 * sub-user's `proxy_username` / `proxy_password` into a ready-to-use proxy URL,
 * building the gateway username with ProxyHat's targeting grammar. Everything
 * here is offline (no network) — see `docs.proxyhat.com/connecting`.
 */

export const PROXYHAT_GATEWAY = "gate.proxyhat.com";
export const PROXYHAT_PORT_HTTP = 8080;
export const PROXYHAT_PORT_SOCKS5 = 1080;

export type ProxyProtocol = "http" | "socks5";

/** AI IP-quality/speed filter tiers accepted by the gateway. */
export type ProxyFilter =
  | "high"
  | "medium"
  | "high-speed-fast"
  | "medium-speed-fast"
  | "none";

export interface ConnectionTargeting {
  /** ISO country code to exit from (lowercased), or "any" (default). */
  country?: string;
  /** Region code, used verbatim as returned by `locations.regions()`. */
  region?: string;
  /** City code, used verbatim as returned by `locations.cities()`. A city REQUIRES a region. */
  city?: string;
  /** ISP code, used verbatim as returned by `locations.isps()`. */
  isp?: string;
  /** `"mobile"` for the mobile pool; omit (or `"residential"`) for residential. */
  type?: "mobile" | "residential";
  /** Only IPv4 exits (`-ipv4-true`). */
  ipv4?: boolean;
  /**
   * Sticky session: keep one IP. `true` generates a session id with the default
   * TTL (30m); a string sets the TTL (e.g. "30m", "12h", "1h30m"). Omit /
   * `false` for a fresh rotating IP per request.
   */
  sticky?: boolean | string;
  /** Explicit sticky session id, 8-32 hex chars (implies a sticky session). */
  sid?: string;
  /** Sticky session TTL: 60..86400 seconds, written as 30m, 12h, 1h1m, 1m30s. Default 30m. */
  ttl?: string;
  /**
   * Keep the same IP until it goes offline, never rotate (`-sid-X-norotate-true`,
   * no TTL). Cannot be combined with `ttl` or a TTL string in `sticky`.
   */
  norotate?: boolean;
  /**
   * AI IP-quality/speed filter tier, with or without the leading "filter-".
   * When OMITTED the gateway applies NO filter (the API's `proxy_descriptors`
   * endpoint, by contrast, defaults to `filter-medium`). `"none"` also omits it.
   */
  filter?: ProxyFilter | string;
}

/** Thrown for an invalid targeting combination, before anything is built. */
export class ConnectionConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConnectionConfigError";
  }
}

const FILTERS = new Set(["high", "high-speed-fast", "medium", "medium-speed-fast"]);
const CODE_RE = /^[A-Za-z0-9_.]+$/;
const SID_RE = /^[0-9a-fA-F]{8,32}$/;
const TTL_RE = /^(?:\d+[hms])+$/;

/**
 * Random lowercase hex string. Uses Web Crypto when available (browsers, edge,
 * Node 19+); falls back to Math.random on older runtimes (Node 18). A sticky
 * session id is a routing key, not a secret, so the fallback is fine.
 */
function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  const webcrypto = (globalThis as { crypto?: { getRandomValues?(a: Uint8Array): void } }).crypto;
  if (webcrypto?.getRandomValues) {
    webcrypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function code(name: string, value: string): string {
  const v = value.trim();
  if (!CODE_RE.test(v)) {
    throw new ConnectionConfigError(
      `${name} "${value}" is not a valid location code. Use the code from the locations API verbatim (letters, digits, "_" or "."; no spaces or dashes).`,
    );
  }
  return v;
}

/** Parse "30m" / "12h" / "1h1m" / "1m30s" into seconds. */
function ttlSeconds(ttl: string): number {
  let total = 0;
  for (const [, n, unit] of ttl.matchAll(/(\d+)([hms])/g)) {
    total += Number(n) * (unit === "h" ? 3600 : unit === "m" ? 60 : 1);
  }
  return total;
}

/**
 * Build a gateway username from a sub-user's base `proxy_username` plus targeting
 * tokens, in ProxyHat's fixed order:
 *
 * `<base>-country-<iso|any>[-region-<code>][-city-<code>][-isp-<code>][-type-mobile][-ipv4-true][-sid-<hex>-ttl-<dur>][-filter-<tier>][-norotate-true]`
 *
 * Throws {@link ConnectionConfigError} for a city without a region, a bad code,
 * session id or TTL, or conflicting session options.
 */
export function buildProxyUsername(base: string, targeting: ConnectionTargeting = {}): string {
  const country = (targeting.country || "any").trim().toLowerCase();
  const parts = [base.trim(), "country", code("country", country)];

  const region = targeting.region?.trim();
  const city = targeting.city?.trim();
  const hasRegion = !!region && region.toLowerCase() !== "any";
  if (city && !hasRegion) {
    throw new ConnectionConfigError(
      "city requires region: the gateway rejects a city without its region. Pass both (locations.cities({ country__code }) returns region_code).",
    );
  }
  if (hasRegion) parts.push("region", code("region", region!));
  if (city) parts.push("city", code("city", city));
  if (targeting.isp?.trim()) parts.push("isp", code("isp", targeting.isp));
  if (targeting.type === "mobile") parts.push("type", "mobile");
  if (targeting.ipv4) parts.push("ipv4", "true");

  // Session: sticky (sid + ttl) or norotate (sid, no ttl, trailing flag).
  const stickyStr =
    typeof targeting.sticky === "string" && !/^(true|1|yes|on)$/i.test(targeting.sticky.trim())
      ? targeting.sticky.trim()
      : undefined;
  const stickyOn =
    targeting.sticky !== undefined && targeting.sticky !== false && targeting.sticky !== "";
  const wantsSession =
    !!targeting.norotate || targeting.sid !== undefined || targeting.ttl !== undefined || stickyOn;
  if (targeting.norotate && (targeting.ttl !== undefined || stickyStr !== undefined)) {
    throw new ConnectionConfigError(
      "norotate cannot be combined with a TTL (a norotate session has no TTL).",
    );
  }
  if (wantsSession) {
    const sid = targeting.sid?.trim() ?? randomHex(8);
    if (!SID_RE.test(sid)) {
      throw new ConnectionConfigError(`sid "${sid}" must be 8-32 hexadecimal characters.`);
    }
    parts.push("sid", sid);
    if (!targeting.norotate) {
      const ttl = (targeting.ttl ?? stickyStr ?? "30m").trim().toLowerCase();
      const secs = TTL_RE.test(ttl) ? ttlSeconds(ttl) : 0;
      if (secs < 60 || secs > 86400) {
        throw new ConnectionConfigError(
          `ttl "${ttl}" is invalid: use 60s..24h written like 30m, 12h, 1h1m or 1m30s.`,
        );
      }
      parts.push("ttl", ttl);
    }
  }

  if (typeof targeting.filter === "string") {
    const filter = targeting.filter.trim().toLowerCase().replace(/^filter-/, "");
    if (filter && filter !== "none") {
      if (!FILTERS.has(filter)) {
        throw new ConnectionConfigError(
          `filter "${targeting.filter}" is not one of high, high-speed-fast, medium, medium-speed-fast, none.`,
        );
      }
      parts.push("filter", filter);
    }
  }
  if (targeting.norotate) parts.push("norotate", "true");

  return parts.join("-");
}

export interface BuildConnectionUrlOptions extends ConnectionTargeting {
  /** Sub-user gateway login (`proxy_username`). */
  username: string;
  /** Sub-user gateway password (`proxy_password`). */
  password: string;
  /**
   * `http` (port 8080, default) or `socks5` (port 1080; the URL scheme is
   * `socks5h://` so hostnames resolve at the gateway, not locally).
   */
  protocol?: ProxyProtocol;
}

/**
 * Build a full proxy connection URL for the ProxyHat gateway, e.g.
 * `http://<user>-country-us:<pass>@gate.proxyhat.com:8080`
 * (SOCKS5: `socks5h://<user>:<pass>@gate.proxyhat.com:1080`).
 */
export function buildConnectionUrl(options: BuildConnectionUrlOptions): string {
  const protocol = options.protocol ?? "http";
  const port = protocol === "socks5" ? PROXYHAT_PORT_SOCKS5 : PROXYHAT_PORT_HTTP;
  const scheme = protocol === "socks5" ? "socks5h" : "http";
  const username = buildProxyUsername(options.username, options);
  return `${scheme}://${encodeURIComponent(username)}:${encodeURIComponent(
    options.password,
  )}@${PROXYHAT_GATEWAY}:${port}`;
}

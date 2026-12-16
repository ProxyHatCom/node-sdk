import type { ProxyHat } from "../client.js";

export class ToolsResource {
  constructor(private client: ProxyHat) {}

  /** Geo / ISP info for an IP (the caller's own IP when omitted). */
  async ip_info(ip?: string): Promise<Record<string, unknown>> {
    return (await this.client.request("GET", "/tools/ip-info", {
      params: ip ? { ip } : undefined,
    })) as Record<string, unknown>;
  }

  /**
   * Check proxies for liveness. Pass newline-separated `host:port:user:pass`
   * lines (up to 2000 characters). The public endpoint may require a
   * Cloudflare Turnstile token (`cf_turnstile_token`).
   */
  async proxy_check(options: {
    proxies: string;
    cf_turnstile_token?: string;
  }): Promise<{ results: unknown[] }> {
    return (await this.client.request("POST", "/tools/proxy-check", {
      json: options as unknown as Record<string, unknown>,
    })) as { results: unknown[] };
  }
}

import type { ProxyHat } from "../client.js";
import type {
  AnalyticsOptions,
  AnalyticsPeriod,
  TimeSeriesResponse,
  TotalResponse,
  DomainBreakdownResponse,
} from "../types/analytics.js";

const PERIOD_ALIASES: Record<string, number> = { "24h": 1, "7d": 2, "30d": 3, "90d": 4 };

function body(options: AnalyticsOptions & { limit?: number } = {}): Record<string, unknown> {
  const period: AnalyticsPeriod = options.period ?? 1;
  const out: Record<string, unknown> = {
    period: typeof period === "string" ? PERIOD_ALIASES[period] : period,
  };
  if (options.user !== undefined) out.user = options.user;
  if (options.agent !== undefined) out.agent = options.agent;
  if (options.timezone !== undefined) out.timezone = options.timezone;
  if (options.limit !== undefined) out.limit = options.limit;
  return out;
}

/**
 * Traffic / request analytics. Periods are presets (1 = 24h, 2 = 7d, 3 = 30d,
 * 4 = 90d); the API has no custom start/end dates. Bandwidth values are bytes.
 */
export class AnalyticsResource {
  constructor(private client: ProxyHat) {}

  async traffic(options?: AnalyticsOptions): Promise<TimeSeriesResponse> {
    return (await this.client.request("POST", "/traffic", {
      json: body(options),
    })) as TimeSeriesResponse;
  }

  async traffic_total(options?: AnalyticsOptions): Promise<TotalResponse> {
    return (await this.client.request("POST", "/traffic/period-total", {
      json: body(options),
    })) as TotalResponse;
  }

  async requests(options?: AnalyticsOptions): Promise<TimeSeriesResponse> {
    return (await this.client.request("POST", "/requests", {
      json: body(options),
    })) as TimeSeriesResponse;
  }

  async requests_total(options?: AnalyticsOptions): Promise<TotalResponse> {
    return (await this.client.request("POST", "/requests/period-total", {
      json: body(options),
    })) as TotalResponse;
  }

  /** Top domains by bandwidth. `limit` is 1..500 (API default 50). */
  async domain_breakdown(
    options?: AnalyticsOptions & { limit?: number },
  ): Promise<DomainBreakdownResponse> {
    return (await this.client.request("POST", "/domain-breakdown", {
      json: body(options),
    })) as DomainBreakdownResponse;
  }
}

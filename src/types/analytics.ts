/** 1 = 24 hours, 2 = 7 days, 3 = 30 days, 4 = 90 days. */
export type AnalyticsPeriod = 1 | 2 | 3 | 4 | "24h" | "7d" | "30d" | "90d";

export interface AnalyticsOptions {
  /** Sub-user uuid, or `"All Users"` (default). */
  user?: string;
  /** `"you"` (default), `"client:<uuid>"` or `"key:<digits>"`. */
  agent?: string;
  period?: AnalyticsPeriod;
  /** IANA timezone, e.g. `"Europe/Berlin"`. */
  timezone?: string;
}

export interface TimeSeriesResponse {
  labels: string[];
  /** Bytes (traffic) or request counts. */
  data: number[];
}

export interface TotalResponse {
  total: number;
  /** Total of the previous period of equal length. */
  previous: number;
}

export interface DomainBreakdownItem {
  domain: string;
  /** Bytes. */
  bandwidth: number;
  requests: number;
}

export interface DomainBreakdownResponse {
  items: DomainBreakdownItem[];
}

export interface RegularPlan {
  id: string;
  name: string;
  gb: number;
  price_per_gb: number;
  price_total: number;
  currency: string;
  [key: string]: unknown;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  gb: number;
  price_per_gb: number;
  price_total: number;
  period: string;
  rollover_enabled: boolean;
  [key: string]: unknown;
}

/** An ISP (static residential) plan, from `GET /plans/isp/{id}`. */
export type IspPlan = Record<string, unknown>;

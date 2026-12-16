export type PaymentType = "regular" | "subscription" | "isp";
export type PaymentGate = "card" | "payhot" | "crypto" | "crypto_setype" | "sbp";

export interface PaymentCreateInput {
  type: PaymentType;
  /** Plan id from `plans.*`. */
  plan_id: string;
  /** Payment rail. Required by the API. */
  gate: PaymentGate;
  /** Required when `gate` is `crypto`; see `payments.cryptocurrencies()`. */
  cryptocurrency_code?: string;
  coupon_code?: string;
  /** At least 1. */
  quantity?: number;
  auto_renew?: boolean;
  /** Apply account credit first. */
  use_credit?: boolean;
  /** uuid of an ISP proxy to renew (type `isp`). */
  renew_proxy_id?: string;
  attribution?: { gclid?: string; wbraid?: string; gbraid?: string };
  device_id?: string;
}

/**
 * Flat response of `POST /payments`. Business errors do NOT come back here;
 * they throw a `ProxyHatError` whose `code` is e.g. `ISP_DISCONTINUED`.
 */
export interface PaymentCreateResponse {
  success: boolean;
  payment_id: string;
  amount_usd?: number;
  credit_applied_usd?: number;
  /** Card / hosted-checkout gates. */
  checkout_url?: string;
  paddle_transaction_id?: string;
}

export interface CryptoInfo {
  code: string;
  currency: string;
  network: string;
  icon?: string | null;
  label?: string | null;
}

export interface PaymentDetails {
  pay_address: string;
  crypto_amount: number;
  amount_usd: number;
  crypto: CryptoInfo;
  status: string;
  tx_hash?: string | null;
  expires_at?: string | null;
  completed_at?: string | null;
}

export interface Payment {
  id: string;
  type: string;
  status: string;
  amount?: number | null;
  currency?: string | null;
  created_at?: string | null;
}

export interface Cryptocurrency {
  code: string;
  currency: string;
  network: string;
  icon?: string | null;
  label?: string | null;
}

/** `GET /payments/geo`: which rails and discounts apply to the caller's country. */
export interface PaymentGeo {
  country_code: string | null;
  methods: string[];
  method_discounts?: Record<string, number>;
  crypto_discount_until?: string | null;
  method_markups?: Record<string, number>;
  payhot_fee?: unknown;
  waiver_required?: boolean;
  card_cap?: unknown;
  tranche_delivery?: unknown;
  [key: string]: unknown;
}

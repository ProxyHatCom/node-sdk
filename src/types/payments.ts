export type PaymentType = "regular" | "subscription" | "isp";
export type PaymentGate = "card" | "payhot" | "crypto" | "crypto_setype" | "sbp";

export interface PaymentCreateBase {
  type: PaymentType;
  /** Plan id from `plans.*`. */
  plan_id: string;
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

/** The `crypto` gate needs the coin; see `payments.cryptocurrencies()`. */
export interface PaymentCreateCrypto extends PaymentCreateBase {
  gate: "crypto";
  cryptocurrency_code: string;
}

export interface PaymentCreateOther extends PaymentCreateBase {
  gate: Exclude<PaymentGate, "crypto">;
  cryptocurrency_code?: string;
}

/** Discriminated by `gate`: `cryptocurrency_code` is required for `crypto`. */
export type PaymentCreateInput = PaymentCreateCrypto | PaymentCreateOther;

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

/**
 * `GET /payments/{id}`. The common fields are always there; the rest depends
 * on the gate (crypto: address and amount, sbp: `amount_rub`, card and payhot:
 * display fields the server adds).
 */
export interface PaymentDetails {
  gate: PaymentGate | string;
  product_type?: string | null;
  plan_name?: string | null;
  amount_usd: number;
  credit_applied_usd?: number | null;
  status: string;
  checkout_url?: string | null;
  expires_at?: string | null;
  completed_at?: string | null;
  is_first_paid?: boolean;
  /** `sbp` only. */
  amount_rub?: number | null;
  /** `crypto` only. */
  pay_address?: string | null;
  crypto_amount?: number | string | null;
  crypto?: CryptoInfo | null;
  hosted_checkout?: boolean;
  tx_hash?: string | null;
  [key: string]: unknown;
}

/** Traffic granted by a completed payment (in `PaymentCheck.traffic`). */
export interface PaymentCheckTraffic {
  regular_bytes: number;
  regular_human: string;
  subscription_bytes: number;
  subscription_human: string;
  total_bytes: number;
  total_human: string;
  peak_bytes: number;
  percent_remaining: number;
  subscription_starts_at?: string | null;
  subscription_expires_at?: string | null;
}

/**
 * `GET /payments/{id}/check`: a short status poll. `is_first_paid` and
 * `traffic` are present only once the payment is completed.
 */
export interface PaymentCheck {
  gate: PaymentGate | string;
  product_type?: string | null;
  status: string;
  tx_hash?: string | null;
  is_first_paid?: boolean;
  traffic?: PaymentCheckTraffic;
}

/** One row of `GET /payments`. Money fields are display strings like "$12.50". */
export interface Payment {
  id: string;
  invoice_id?: string | null;
  created_at?: string | null;
  product_type?: string | null;
  payment_type?: string | null;
  purchase_category?: string | null;
  /** GB in the plan snapshot (a number like 10 or 0.5); null for ISP orders. */
  amount_traffic?: number | null;
  total_price: string;
  credit_applied?: string | null;
  amount_charged?: string | null;
  status: string;
  download_url?: string | null;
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

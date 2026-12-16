/** Laravel paginator, as returned in `payload` by reseller list endpoints. */
export interface Paginated<T> {
  current_page: number;
  data: T[];
  per_page: number;
  total: number;
  last_page: number;
  [key: string]: unknown;
}

export type ResellerRecord = Record<string, unknown> & { id: string };

export interface ResellerAccount {
  [key: string]: unknown;
}

export interface ResellerWebhook {
  url: string | null;
  [key: string]: unknown;
}

export interface ResellerOrderInput {
  plan_id: string;
  quantity: number;
  /** Your own reference for the order (echoed back, filterable). */
  external_ref?: string;
  auto_renew?: boolean;
  /**
   * Required. Sent as the `Idempotency-Key` header. Repeating the same key and
   * body replays the first result; the same key with a different body is a 409.
   */
  idempotency_key: string;
}

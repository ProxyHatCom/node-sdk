import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type {
  Paginated,
  ResellerRecord,
  ResellerAccount,
  ResellerWebhook,
  ResellerOrderInput,
} from "../types/reseller.js";

type Params = Record<string, unknown>;

function idemHeader(key: string): Record<string, string> {
  if (!key) throw new Error("idempotency_key is required (sent as the Idempotency-Key header).");
  return { "Idempotency-Key": key };
}

export class ResellerCatalogResource {
  constructor(private client: ProxyHat) {}

  async list(): Promise<ResellerRecord[]> {
    return (await this.client.request("GET", "/reseller/catalog")) as ResellerRecord[];
  }

  async get(plan: string): Promise<ResellerRecord> {
    return (await this.client.request("GET", `/reseller/catalog/${seg(plan)}`)) as ResellerRecord;
  }
}

export class ResellerTopupsResource {
  constructor(private client: ProxyHat) {}

  /** Start a crypto top-up of the reseller balance (`amount_usd` >= 0.01). */
  async create(options: { amount_usd: number; cryptocurrency_code: string }): Promise<ResellerRecord> {
    return (await this.client.request("POST", "/reseller/topups", {
      json: options,
    })) as ResellerRecord;
  }

  async list(options?: {
    status?: "created" | "pending" | "completed" | "expired" | "failed";
    per_page?: number;
    page?: number;
  }): Promise<Paginated<ResellerRecord>> {
    return (await this.client.request("GET", "/reseller/topups", {
      params: options as Params | undefined,
    })) as Paginated<ResellerRecord>;
  }

  async get(id: string): Promise<ResellerRecord> {
    return (await this.client.request("GET", `/reseller/topups/${seg(id)}`)) as ResellerRecord;
  }
}

export class ResellerOrdersResource {
  constructor(private client: ProxyHat) {}

  /** Price an order without placing it. */
  async quote(options: { plan_id: string; quantity: number }): Promise<ResellerRecord> {
    return (await this.client.request("POST", "/reseller/orders/quote", {
      json: options,
    })) as ResellerRecord;
  }

  /** Place an order. `idempotency_key` is required (Idempotency-Key header). */
  async create(options: ResellerOrderInput): Promise<ResellerRecord> {
    const { idempotency_key, ...body } = options;
    return (await this.client.request("POST", "/reseller/orders", {
      json: body,
      headers: idemHeader(idempotency_key),
    })) as ResellerRecord;
  }

  async list(options?: {
    status?: "pending" | "provisioning" | "fulfilled" | "failed" | "refunded";
    external_ref?: string;
    from?: string;
    to?: string;
    per_page?: number;
    page?: number;
  }): Promise<Paginated<ResellerRecord>> {
    return (await this.client.request("GET", "/reseller/orders", {
      params: options as Params | undefined,
    })) as Paginated<ResellerRecord>;
  }

  async get(id: string): Promise<ResellerRecord> {
    return (await this.client.request("GET", `/reseller/orders/${seg(id)}`)) as ResellerRecord;
  }
}

export class ResellerProxiesResource {
  constructor(private client: ProxyHat) {}

  async list(options?: {
    external_ref?: string;
    /** Two-letter country code. */
    country?: string;
    status?: "active" | "expired";
    expiring_within_days?: number;
    per_page?: number;
    page?: number;
  }): Promise<Paginated<ResellerRecord>> {
    return (await this.client.request("GET", "/reseller/proxies", {
      params: options as Params | undefined,
    })) as Paginated<ResellerRecord>;
  }

  async get(id: string): Promise<ResellerRecord> {
    return (await this.client.request("GET", `/reseller/proxies/${seg(id)}`)) as ResellerRecord;
  }

  async update(
    id: string,
    options: { notes?: string | null; external_ref?: string | null; auto_renew?: boolean },
  ): Promise<ResellerRecord> {
    return (await this.client.request("PATCH", `/reseller/proxies/${seg(id)}`, {
      json: options,
    })) as ResellerRecord;
  }

  /** Renew a proxy. `idempotency_key` is required (Idempotency-Key header). */
  async renew(id: string, options: { idempotency_key: string }): Promise<ResellerRecord> {
    return (await this.client.request("POST", `/reseller/proxies/${seg(id)}/renew`, {
      headers: idemHeader(options.idempotency_key),
    })) as ResellerRecord;
  }

  /** Connectivity test. An expired proxy answers 422. */
  async test(id: string): Promise<ResellerRecord> {
    return (await this.client.request("POST", `/reseller/proxies/${seg(id)}/test`)) as ResellerRecord;
  }
}

export class ResellerWebhookResource {
  constructor(private client: ProxyHat) {}

  async get(): Promise<ResellerWebhook> {
    return (await this.client.request("GET", "/reseller/webhook")) as ResellerWebhook;
  }

  /** Set the delivery URL (https only, up to 500 characters). */
  async update(options: { url: string }): Promise<ResellerWebhook> {
    return (await this.client.request("PUT", "/reseller/webhook", {
      json: options,
    })) as ResellerWebhook;
  }

  async deliveries(options?: { per_page?: number; page?: number }): Promise<Paginated<ResellerRecord>> {
    return (await this.client.request("GET", "/reseller/webhook/deliveries", {
      params: options as Params | undefined,
    })) as Paginated<ResellerRecord>;
  }

  /** Rotate the signing secret. The new secret is returned ONCE. */
  async rotate_secret(): Promise<ResellerRecord> {
    return (await this.client.request(
      "POST",
      "/reseller/webhook/rotate-secret",
    )) as ResellerRecord;
  }
}

/**
 * Reseller API (wholesale ISP proxies). Needs an approved reseller account:
 * call `apply()` first. Rate limit is 120 requests per minute.
 */
export class ResellerResource {
  readonly catalog: ResellerCatalogResource;
  readonly topups: ResellerTopupsResource;
  readonly orders: ResellerOrdersResource;
  readonly proxies: ResellerProxiesResource;
  readonly webhook: ResellerWebhookResource;

  constructor(private client: ProxyHat) {
    this.catalog = new ResellerCatalogResource(client);
    this.topups = new ResellerTopupsResource(client);
    this.orders = new ResellerOrdersResource(client);
    this.proxies = new ResellerProxiesResource(client);
    this.webhook = new ResellerWebhookResource(client);
  }

  /** Apply for a reseller account. */
  async apply(options: { name: string; website: string; expected_volume: string }): Promise<unknown> {
    return await this.client.request("POST", "/reseller/apply", { json: options });
  }

  async account(): Promise<ResellerAccount> {
    return (await this.client.request("GET", "/reseller/account")) as ResellerAccount;
  }

  /** Balance ledger. */
  async ledger(options?: {
    type?: "deposit" | "purchase" | "renewal" | "refund" | "adjustment";
    from?: string;
    to?: string;
    /** Up to 200. */
    per_page?: number;
    page?: number;
  }): Promise<Paginated<ResellerRecord>> {
    return (await this.client.request("GET", "/reseller/ledger", {
      params: options as Params | undefined,
    })) as Paginated<ResellerRecord>;
  }
}

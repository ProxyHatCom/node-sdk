import type { ProxyHat } from "../client.js";
import type {
  Payment,
  PaymentCreateInput,
  PaymentCreateResponse,
  PaymentDetails,
  PaymentGeo,
  Cryptocurrency,
} from "../types/payments.js";

export class PaymentsResource {
  constructor(private client: ProxyHat) {}

  /** `GET /payments` (answers `{success, data: [...]}`). */
  async list(): Promise<Payment[]> {
    return (await this.client.request("GET", "/payments")) as Payment[];
  }

  /**
   * Create a payment. `gate` is required (`card`, `payhot`, `crypto`,
   * `crypto_setype`, `sbp`); `cryptocurrency_code` is required for `crypto`.
   * POST is never retried on 5xx, so a failed call does not create two
   * payments. Business refusals throw a `ProxyHatError` with `code` set
   * (e.g. `ISP_DISCONTINUED`, `TRAFFIC_PURCHASE_BLOCKED`, `CARD_CAP_EXCEEDED`).
   */
  async create(options: PaymentCreateInput): Promise<PaymentCreateResponse> {
    return (await this.client.requestBody("POST", "/payments", {
      json: options as unknown as Record<string, unknown>,
    })) as unknown as PaymentCreateResponse;
  }

  /** `GET /payments/geo`: rails, discounts and caps for the caller's country. */
  async geo(): Promise<PaymentGeo> {
    return (await this.client.requestBody("GET", "/payments/geo")) as unknown as PaymentGeo;
  }

  async get(id: string): Promise<PaymentDetails> {
    return (await this.client.request("GET", `/payments/${id}`)) as PaymentDetails;
  }

  async check(id: string): Promise<PaymentDetails> {
    return (await this.client.request("GET", `/payments/${id}/check`)) as PaymentDetails;
  }

  /** Download the invoice as a raw `Response` (PDF). */
  async invoice(id: string, options?: { format?: string }): Promise<Response> {
    return await this.client.requestRaw("GET", `/payments/${id}/invoice`, {
      params: { format: options?.format ?? "pdf" },
    });
  }

  async cryptocurrencies(): Promise<Cryptocurrency[]> {
    return (await this.client.request(
      "GET",
      "/payments/cryptocurrencies",
    )) as Cryptocurrency[];
  }
}

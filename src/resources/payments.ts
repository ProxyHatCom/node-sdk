import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type {
  Payment,
  PaymentCheck,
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
    return (await this.client.request("GET", `/payments/${seg(id)}`)) as PaymentDetails;
  }

  /** Status poll. `traffic` and `is_first_paid` appear once the payment is completed. */
  async check(id: string): Promise<PaymentCheck> {
    return (await this.client.request("GET", `/payments/${seg(id)}/check`)) as PaymentCheck;
  }

  /** Download the invoice as a raw `Response` (PDF). */
  async invoice(id: string, options?: { format?: string }): Promise<Response> {
    return await this.client.requestRaw("GET", `/payments/${seg(id)}/invoice`, {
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

import type { ProxyHat } from "../client.js";

/** The account's recurring traffic subscription. */
export class SubscriptionResource {
  constructor(private client: ProxyHat) {}

  /** Cancel the subscription (no body). */
  async cancel(): Promise<unknown> {
    return await this.client.request("POST", "/subscription/cancel");
  }

  /**
   * URL of the card-billing portal. Throws a `ProxyHatError` with code
   * `NO_BILLING_PORTAL` when the subscription was not paid by card.
   */
  async billing_portal(): Promise<{ portal_url: string }> {
    const body = await this.client.requestBody("POST", "/subscription/billing-portal");
    return { portal_url: body.portal_url as string };
  }
}

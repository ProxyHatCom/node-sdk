import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type { RegularPlan, SubscriptionPlan, IspPlan } from "../types/plans.js";

export class PlansResource {
  constructor(private client: ProxyHat) {}

  /** `GET /regular-options` */
  async list_regular(): Promise<RegularPlan[]> {
    return (await this.client.request("GET", "/regular-options")) as RegularPlan[];
  }

  /** `GET /subscription-plans` */
  async list_subscriptions(): Promise<SubscriptionPlan[]> {
    return (await this.client.request("GET", "/subscription-plans")) as SubscriptionPlan[];
  }

  async get_regular(name: string): Promise<RegularPlan> {
    return (await this.client.request("GET", `/plans/regular/${seg(name)}`)) as RegularPlan;
  }

  async get_subscription(name: string): Promise<SubscriptionPlan> {
    return (await this.client.request("GET", `/plans/subscription/${seg(name)}`)) as SubscriptionPlan;
  }

  /** `GET /plans/isp/{id}`. Pass `renew_proxy_id` to price a renewal of an existing ISP proxy. */
  async get_isp(id: string, options?: { renew_proxy_id?: string }): Promise<IspPlan> {
    return (await this.client.request("GET", `/plans/isp/${seg(id)}`, {
      params: options as Record<string, unknown> | undefined,
    })) as IspPlan;
  }

  async pricing_regular(): Promise<unknown[]> {
    return (await this.client.request("GET", "/pricing/regular")) as unknown[];
  }

  async pricing_subscriptions(): Promise<unknown[]> {
    return (await this.client.request("GET", "/pricing/subscriptions")) as unknown[];
  }
}

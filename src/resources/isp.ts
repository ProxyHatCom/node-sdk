import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type { IspProxy, IspHistory, IspTestResult } from "../types/isp.js";

/**
 * ISP (static residential) proxies. Requires ISP access on the account;
 * otherwise the API answers 403.
 */
export class IspProxiesResource {
  constructor(private client: ProxyHat) {}

  async list(): Promise<IspProxy[]> {
    return (await this.client.request("GET", "/isp-proxies")) as IspProxy[];
  }

  /** Past and expired proxies plus their renewals. */
  async history(): Promise<IspHistory> {
    return (await this.client.request("GET", "/isp-proxies/history")) as IspHistory;
  }

  async get(id: string): Promise<IspProxy> {
    return (await this.client.request("GET", `/isp-proxies/${seg(id)}`)) as IspProxy;
  }

  /** Set the note on a proxy (`null` clears it; up to 255 characters). */
  async update_notes(id: string, notes: string | null): Promise<IspProxy> {
    return (await this.client.request("PATCH", `/isp-proxies/${seg(id)}`, {
      json: { notes },
    })) as IspProxy;
  }

  /** Run a connectivity test through the proxy. */
  async test(id: string): Promise<IspTestResult> {
    return (await this.client.request("POST", `/isp-proxies/${seg(id)}/test`)) as IspTestResult;
  }
}

export class IspStoreResource {
  constructor(private client: ProxyHat) {}

  async catalog(): Promise<unknown> {
    return await this.client.request("GET", "/isp-store/catalog");
  }

  /** Ask for a tariff that is not in the catalog. */
  async tariff_request(options: { plan_id: string }): Promise<unknown> {
    return await this.client.requestBody("POST", "/isp-store/tariff-request", {
      json: options,
    });
  }
}

export class IspSubscriptionsResource {
  constructor(private client: ProxyHat) {}

  /** Cancel the auto-renewal of an ISP subscription. */
  async cancel(id: string): Promise<unknown> {
    return await this.client.request("POST", `/isp-subscriptions/${seg(id)}/cancel`);
  }
}

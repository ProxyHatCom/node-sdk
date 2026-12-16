import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type { ProxyTestInput, ProxyTestOperation } from "../types/proxy-test.js";

export class ProxyTestsResource {
  constructor(private client: ProxyHat) {}

  /** Test a saved connection or descriptor target using the sub-user's traffic. */
  async create(options: ProxyTestInput): Promise<ProxyTestOperation> {
    return (await this.client.request("POST", "/proxy-tests", {
      json: options,
    })) as ProxyTestOperation;
  }

  async get(id: string): Promise<ProxyTestOperation> {
    return (await this.client.request("GET", `/proxy-tests/${seg(id)}`)) as ProxyTestOperation;
  }
}

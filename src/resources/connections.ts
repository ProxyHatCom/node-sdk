import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type { ProxyConnection } from "../types/proxy-connection.js";

export class ConnectionsResource {
  constructor(private client: ProxyHat) {}

  /** Up to 100 most recently used connections. Defaults to active only. */
  async list(options?: { status?: "active" | "all" }): Promise<ProxyConnection[]> {
    return (await this.client.request("GET", "/connections", {
      params: options,
    })) as ProxyConnection[];
  }

  async get(id: string): Promise<ProxyConnection> {
    return (await this.client.request("GET", `/connections/${seg(id)}`)) as ProxyConnection;
  }

  /** Revokes the saved id. Already issued proxy URLs keep working. */
  async revoke(id: string): Promise<ProxyConnection> {
    return (await this.client.request("DELETE", `/connections/${seg(id)}`)) as ProxyConnection;
  }
}

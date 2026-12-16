import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type { Preferences, APIKey } from "../types/profile.js";

export class ProfileResource {
  constructor(private client: ProxyHat) {}

  async get_preferences(): Promise<Preferences> {
    return (await this.client.request(
      "GET",
      "/profile/preferences",
    )) as Preferences;
  }

  async update_preferences(
    preferences: Record<string, unknown>,
  ): Promise<Preferences> {
    return (await this.client.request("PUT", "/profile/preferences", {
      json: preferences,
    })) as Preferences;
  }

  async list_api_keys(): Promise<APIKey[]> {
    return (await this.client.request(
      "GET",
      "/profile/api-keys",
    )) as APIKey[];
  }

  /**
   * `abilities` limits the key (e.g. `["sub-users:read"]`); omitted means full
   * access (`*`). A key cannot be given more than the calling key has.
   */
  async create_api_key(options?: { name?: string; abilities?: string[] }): Promise<APIKey> {
    return (await this.client.request("POST", "/profile/api-keys", {
      json: (options ?? {}) as Record<string, unknown>,
    })) as APIKey;
  }

  async delete_api_key(id: string): Promise<void> {
    await this.client.request("DELETE", `/profile/api-keys/${seg(id)}`);
  }

  async regenerate_api_key(id: string): Promise<APIKey> {
    return (await this.client.request(
      "POST",
      `/profile/api-keys/${seg(id)}/regenerate`,
    )) as APIKey;
  }
}

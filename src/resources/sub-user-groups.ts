import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import { NotFoundError } from "../errors.js";
import type { SubUserGroup } from "../types/sub-user-group.js";

export class SubUserGroupsResource {
  constructor(private client: ProxyHat) {}

  async list(): Promise<SubUserGroup[]> {
    return (await this.client.request("GET", "/sub-user-groups")) as SubUserGroup[];
  }

  /** `name` up to 100 characters, `description` up to 5000. */
  async create(options: { name: string; description?: string }): Promise<SubUserGroup> {
    return (await this.client.request("POST", "/sub-user-groups", {
      json: options as unknown as Record<string, unknown>,
    })) as SubUserGroup;
  }

  /**
   * The API has no "show" route for groups, so this lists all groups and
   * filters client-side. Throws NotFoundError when no group has that id.
   */
  async get(id: string): Promise<SubUserGroup> {
    const found = (await this.list()).find((g) => g.id === id);
    if (!found) throw new NotFoundError(`Sub-user group ${id} not found`);
    return found;
  }

  async update(
    id: string,
    options: { name?: string; description?: string },
  ): Promise<SubUserGroup> {
    return (await this.client.request("PUT", `/sub-user-groups/${seg(id)}`, {
      json: options as unknown as Record<string, unknown>,
    })) as SubUserGroup;
  }

  async delete(id: string): Promise<void> {
    await this.client.request("DELETE", `/sub-user-groups/${seg(id)}`);
  }
}

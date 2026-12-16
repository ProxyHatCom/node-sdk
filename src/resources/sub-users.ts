import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import type {
  SubUser,
  SubUserCreateInput,
  SubUserUpdateInput,
  SubUserDeleteResponse,
  ResetUsageResponse,
  BulkDeleteResponse,
} from "../types/sub-user.js";

export class SubUsersResource {
  constructor(private client: ProxyHat) {}

  async list(): Promise<SubUser[]> {
    return (await this.client.request("GET", "/sub-users")) as SubUser[];
  }

  async get(uuid: string): Promise<SubUser> {
    return (await this.client.request("GET", `/sub-users/${seg(uuid)}`)) as SubUser;
  }

  /**
   * Create a sub-user. `traffic_limit` is INTEGER BYTES (use `gb(5)`); `0`
   * cuts the sub-user off, it does NOT mean unlimited.
   */
  async create(options: SubUserCreateInput): Promise<SubUser> {
    return (await this.client.request("POST", "/sub-users", {
      json: options as unknown as Record<string, unknown>,
    })) as SubUser;
  }

  /** Update a sub-user. The uuid is sent in the path and in the body. */
  async update(uuid: string, options: SubUserUpdateInput): Promise<SubUser> {
    return (await this.client.request("PUT", `/sub-users/${seg(uuid)}`, {
      json: { ...options, uuid } as unknown as Record<string, unknown>,
    })) as SubUser;
  }

  /** Delete a sub-user (asynchronous: the status becomes `deleting`). */
  async delete(uuid: string, options?: { twofa_code?: string }): Promise<SubUserDeleteResponse> {
    return (await this.client.request("DELETE", `/sub-users/${seg(uuid)}`, {
      json: { uuid, ...options },
    })) as SubUserDeleteResponse;
  }

  /** Reset the usage counter of the given sub-users. Returns the refreshed sub-users. */
  async reset_usage(ids: string[]): Promise<SubUser[]> {
    return (await this.client.request("POST", "/sub-users/reset-usage", {
      json: { ids },
    })) as SubUser[];
  }

  async bulk_delete(
    ids: string[],
    options?: { twofa_code?: string },
  ): Promise<BulkDeleteResponse> {
    return (await this.client.request("POST", "/sub-users/bulk-delete", {
      json: { ids, ...options },
    })) as BulkDeleteResponse;
  }

  /** Move sub-users into a group (`null` removes them from any group). */
  async bulk_move_to_group(
    ids: string[],
    sub_user_group_id?: string | null,
  ): Promise<unknown> {
    return await this.client.request("POST", "/sub-users/bulk-move-to-group", {
      json: { ids, sub_user_group_id: sub_user_group_id ?? null },
    });
  }
}

export interface SubUser {
  uuid: string;
  proxy_username: string;
  /** Gateway password. Present on list/get; masked for suspended/deleting sub-users. */
  proxy_password?: string;
  is_default_user: boolean;
  /** Bytes used. */
  used_traffic: number;
  /** False means the sub-user has no traffic cap (unlimited); `traffic_limit` is then not a cap. */
  is_traffic_limited?: boolean;
  /** Cap in BYTES. `0` means the sub-user is cut off, not unlimited. */
  traffic_limit: number;
  lifecycle_status: string;
  /** True while the sub-user is awaiting provider registration (it 401s until then). */
  provisioning?: boolean;
  /** ISO timestamp when the sub-user was suspended (traffic overage), else null. */
  suspended_at?: string | null;
  name: string | null;
  notes: string | null;
  sub_user_group_id: string | null;
  created_at: string;
}

export interface SubUserCreateInput {
  /** 9-40 alphanumeric characters. */
  proxy_password: string;
  /** Cap in integer BYTES (`gb(5)`). `0` cuts the sub-user off. */
  traffic_limit?: number;
  /** Up to 40 characters. */
  name?: string;
  /** Up to 5000 characters. */
  notes?: string;
  sub_user_group_id?: string | null;
  /** Required when the account has 2FA enabled. */
  twofa_code?: string;
}

export interface SubUserUpdateInput {
  proxy_password?: string;
  traffic_limit?: number;
  name?: string;
  notes?: string;
  sub_user_group_id?: string | null;
  twofa_code?: string;
}

export interface SubUserDeleteResponse {
  deleted: boolean;
  status: string;
}

export type ResetUsageResponse = SubUser[];

export interface BulkDeleteResponse {
  requested: number;
  deleted: number;
  skipped: number;
  not_found: number;
  failed: number;
}

import type { DescriptorFilter, ProxyDescriptorInput } from "./proxy-descriptor.js";

export interface ProxyConnection {
  connection_id: string;
  name: string | null;
  sub_user_uuid: string;
  params: {
    location: NonNullable<ProxyDescriptorInput["location"]> | [];
    connection_type: "residential" | "mobile";
    ipv4_only: boolean;
    session: NonNullable<ProxyDescriptorInput["session"]>;
    filter: DescriptorFilter;
    [key: string]: unknown;
  };
  status: "active" | "expired" | "revoked";
  created_at: string | null;
  last_used_at: string | null;
  expires_at: string;
  revoked_at: string | null;
}

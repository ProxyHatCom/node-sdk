import type { ProxyProtocol } from "../connection.js";
import type { DescriptorFilter, ProxyDescriptorInput } from "./proxy-descriptor.js";

export type ProxyTestInput = ProxyDescriptorInput & {
  /** Defaults to full. Summary may reuse a successful test from the last 10 minutes. */
  mode?: "full" | "summary";
  /** Up to 128 characters. Reuse with the same body to replay the result. */
  idempotency_key?: string;
  budget?: {
    /** 1..3, default 3. */
    max_attempts?: number;
    /** 2048..65536 bytes, estimated at 2048 per attempt. */
    max_payload_bytes?: number;
  };
};

export interface ProxyTestOperation {
  operation_id: string;
  type: "proxy_test";
  status: "running" | "succeeded" | "failed";
  connection_id: string | null;
  created_at: string | null;
  target?: {
    protocol: ProxyProtocol;
    host: string;
    port: number;
    sub_user_uuid: string;
    location: NonNullable<ProxyDescriptorInput["location"]>;
    connection_type: "residential" | "mobile";
    filter: DescriptorFilter;
  };
  observed?: {
    ip: string | null;
    family: "ipv4" | "ipv6" | null;
    country: string | null;
    country_name: string | null;
    city: string | null;
    geo_source: string;
    country_match: "match" | "mismatch" | "unknown";
    family_match?: "match" | "mismatch";
  } | null;
  session?: {
    mode: "rotating" | "sticky" | "norotate";
    id: string | null;
    ttl_effective_seconds: number | null;
  };
  timing?: {
    started_at: string;
    finished_at: string;
    latency_ms: number | null;
    attempts: number;
  };
  usage?: {
    max_payload_bytes: number;
    estimated_bytes: number;
    billable_bytes: null;
    accounting_status: "unavailable" | "not_billable";
    note: string;
  };
  error?: {
    code: "insufficient_traffic" | "auth_failed" | "timeout" | "upstream_http_error" | "unreachable" | "interrupted";
    message: string;
    detail?: string | null;
    http_status?: number | null;
  } | null;
  cached?: boolean;
  age_seconds?: number;
  replayed?: boolean;
}

import type { ProxyProtocol } from "../connection.js";

export type DescriptorFilter =
  | "filter-high"
  | "filter-high-speed-fast"
  | "filter-medium"
  | "filter-medium-speed-fast"
  | "none";

export interface ProxyDescriptorInput {
  /** UUID of an ACTIVE sub-user to connect through. */
  sub_user_uuid: string;
  protocol: ProxyProtocol;
  /** Codes without spaces or dashes. A city REQUIRES a region (422 otherwise). */
  location?: {
    country?: string;
    region?: string;
    city?: string;
    isp?: string;
  };
  connection_type?: "residential" | "mobile";
  ipv4_only?: boolean;
  session?: {
    mode: "rotating" | "sticky" | "norotate";
    /** `30m` or `12h`. */
    ttl?: "30m" | "12h";
    /** Custom TTL in seconds, 60..86400. */
    ttl_seconds?: number;
    /** 8-32 hex characters. */
    id?: string;
  };
  /** Defaults to `filter-medium` on this endpoint (the bare gateway applies none). */
  filter?: DescriptorFilter;
}

/** Server-built connection descriptor (POST /v1/proxy-descriptors). */
export interface ProxyDescriptor {
  provider_id: string;
  sub_user_uuid: string;
  protocol: ProxyProtocol;
  filter: string;
  host: string;
  port: number;
  username: string;
  password: string;
  /** Ready-to-use connection URL. */
  url: string;
  host_socks5: string;
  host_http: string;
  ttl_effective_seconds?: number | null;
}

export interface Preferences {
  data: Record<string, unknown>;
}

export interface APIKey {
  /** Sanctum token id (an integer on the server; kept as `number | string` for compatibility). */
  id: number | string;
  name: string | null;
  plain_text_token?: string | null;
  abilities?: string[];
  expires_at?: string | null;
  last_used_at?: string | null;
  created_at?: string | null;
}

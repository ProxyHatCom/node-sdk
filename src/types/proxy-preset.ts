export interface ProxyPresetData {
  form: unknown[];
  location: unknown[];
  [key: string]: unknown;
}

export interface ProxyPreset {
  id: string;
  name: string;
  data: ProxyPresetData;
  created_at?: string | null;
}

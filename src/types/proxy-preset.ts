/** Generator settings saved in a preset. The API requires every listed key. */
export interface ProxyPresetForm {
  connectionType: string;
  sessionType: string;
  sessionDuration: number;
  sessionDurationSec: number;
  protocol: string;
  outputFormat: string;
  template: string;
  customTemplate: string;
  count: number;
  host: string;
  port: number;
  aiFilter: string;
  [key: string]: unknown;
}

/** Location saved in a preset. Use `"any"` for an unset region, city or ISP. */
export interface ProxyPresetLocation {
  country: string;
  region: string;
  city: string;
  isp: string;
  zipcode: string;
  [key: string]: unknown;
}

export interface ProxyPresetData {
  form: ProxyPresetForm;
  location: ProxyPresetLocation;
  [key: string]: unknown;
}

export interface ProxyPreset {
  id: string;
  name: string;
  data: ProxyPresetData;
  created_at?: string | null;
}

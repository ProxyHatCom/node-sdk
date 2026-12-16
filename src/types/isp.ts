/** An ISP (static residential) proxy. Fields beyond the common ones are passed through. */
export interface IspProxy {
  id: string;
  notes?: string | null;
  [key: string]: unknown;
}

export interface IspHistory {
  proxies: IspProxy[];
  renewals: unknown[];
}

export interface IspTestResult {
  [key: string]: unknown;
}

import { seg } from "./path.js";
import type { ProxyHat } from "../client.js";
import { NotFoundError } from "../errors.js";
import type { ProxyPreset, ProxyPresetData } from "../types/proxy-preset.js";

export class ProxyPresetsResource {
  constructor(private client: ProxyHat) {}

  async list(): Promise<ProxyPreset[]> {
    return (await this.client.request("GET", "/proxy-presets")) as ProxyPreset[];
  }

  /** `data` must carry `form` (array) and `location` (array). */
  async create(options: { name: string; data: ProxyPresetData }): Promise<ProxyPreset> {
    return (await this.client.request("POST", "/proxy-presets", {
      json: options as unknown as Record<string, unknown>,
    })) as ProxyPreset;
  }

  /**
   * The API has no "show" route for presets, so this lists all presets and
   * filters client-side. Throws NotFoundError when no preset has that id.
   */
  async get(id: string): Promise<ProxyPreset> {
    const found = (await this.list()).find((p) => p.id === id);
    if (!found) throw new NotFoundError(`Proxy preset ${id} not found`);
    return found;
  }

  async update(
    id: string,
    options: { name?: string; data?: ProxyPresetData },
  ): Promise<ProxyPreset> {
    return (await this.client.request("PUT", `/proxy-presets/${seg(id)}`, {
      json: options as unknown as Record<string, unknown>,
    })) as ProxyPreset;
  }

  async delete(id: string): Promise<void> {
    await this.client.request("DELETE", `/proxy-presets/${seg(id)}`);
  }
}

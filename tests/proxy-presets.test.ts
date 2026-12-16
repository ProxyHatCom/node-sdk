import { describe, it, expect, vi, beforeEach } from "vitest";
import { ProxyHat } from "../src/client.js";
import type { ProxyPresetData } from "../src/index.js";

function mockFetch(body: unknown, status = 200) {
  return vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
  });
}

const DATA: ProxyPresetData = {
  form: {
    connectionType: "residential",
    sessionType: "sticky",
    sessionDuration: 10,
    sessionDurationSec: 600,
    protocol: "http",
    outputFormat: "host:port:user:pass",
    template: "default",
    customTemplate: "",
    count: 1,
    host: "gate.proxyhat.com",
    port: 8080,
    aiFilter: "filter-medium",
  },
  location: { country: "us", region: "any", city: "any", isp: "any", zipcode: "" },
};

const PRESET = {
  id: "p-1",
  name: "US Residential",
  data: DATA,
  created_at: "2026-01-01T00:00:00Z",
};

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("ProxyPresetsResource", () => {
  it("list", async () => {
    vi.stubGlobal("fetch", mockFetch({ payload: [PRESET] }));

    const client = new ProxyHat({ apiKey: "ph_test" });
    const result = await client.proxy_presets.list();
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("US Residential");
  });

  it("create", async () => {
    vi.stubGlobal("fetch", mockFetch({ payload: PRESET }));

    const client = new ProxyHat({ apiKey: "ph_test" });
    const result = await client.proxy_presets.create({
      name: "US Residential",
      data: DATA,
    });
    expect(result.id).toBe("p-1");
    const [, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(JSON.parse(init.body as string).data.form.connectionType).toBe("residential");
  });

  it("get", async () => {
    vi.stubGlobal("fetch", mockFetch({ payload: [PRESET] }));

    const client = new ProxyHat({ apiKey: "ph_test" });
    const result = await client.proxy_presets.get("p-1");
    expect(result.name).toBe("US Residential");
  });

  it("update", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch({ payload: { ...PRESET, name: "EU Mobile" } }),
    );

    const client = new ProxyHat({ apiKey: "ph_test" });
    const result = await client.proxy_presets.update("p-1", { name: "EU Mobile" });
    expect(result.name).toBe("EU Mobile");
  });

  it("delete", async () => {
    vi.stubGlobal("fetch", mockFetch({ payload: null }));

    const client = new ProxyHat({ apiKey: "ph_test" });
    await expect(client.proxy_presets.delete("p-1")).resolves.toBeUndefined();
  });
});

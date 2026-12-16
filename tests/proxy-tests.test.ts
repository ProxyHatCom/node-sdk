import { describe, it, expect, vi, beforeEach } from "vitest";
import { APIError, GoneError, ProxyHat } from "../src/index.js";
import type { ProxyDescriptorInput, ProxyTestInput } from "../src/index.js";

function mockFetch(body: unknown, status = 200) {
  const mock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

const CONNECTION = { connection_id: "c-1", status: "active", params: { location: [] } };
const OPERATION = {
  operation_id: "op-1",
  type: "proxy_test",
  status: "succeeded",
  connection_id: "c-1",
  created_at: "2026-12-16T00:00:00Z",
  observed: { ip: "192.0.2.1", country_match: "match", extra: true },
  timing: { latency_ms: 123, attempts: 1 },
  usage: { estimated_bytes: 2048, billable_bytes: null },
  error: null,
};

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("ProxyDescriptorsResource", () => {
  it("rebuilds a saved connection with a protocol override", async () => {
    const payload = { connection_id: "c-1", connection_expires_at: "2027-01-15T00:00:00Z" };
    const mock = mockFetch({ payload });
    const client = new ProxyHat({ apiKey: "ph_test" });
    const result = await client.proxy_descriptors.create({ connection_id: "c-1", protocol: "socks5" });
    expect(result).toEqual(payload);
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ connection_id: "c-1", protocol: "socks5" });
  });

  it("maps expired connections to GoneError", async () => {
    mockFetch({ success: false, code: "connection_expired", description: "Expired" }, 410);
    const client = new ProxyHat({ apiKey: "ph_test" });
    await expect(client.proxy_descriptors.create({ connection_id: "c-1" })).rejects.toBeInstanceOf(GoneError);
  });
});

describe("ConnectionsResource", () => {
  it("lists active connections by default and accepts status=all", async () => {
    const mock = mockFetch({ payload: [CONNECTION] });
    const client = new ProxyHat({ apiKey: "ph_test" });
    expect(await client.connections.list()).toEqual([CONNECTION]);
    expect(mock.mock.calls[0][0]).toMatch(/\/connections$/);
    await client.connections.list({ status: "all" });
    expect(mock.mock.calls[1][0]).toMatch(/\/connections\?status=all$/);
  });

  it("gets one connection", async () => {
    const mock = mockFetch({ payload: CONNECTION });
    const client = new ProxyHat({ apiKey: "ph_test" });
    expect(await client.connections.get("c-1")).toEqual(CONNECTION);
    expect(mock.mock.calls[0][0]).toMatch(/\/connections\/c-1$/);
    expect(mock.mock.calls[0][1].method).toBe("GET");
  });

  it("returns the revoked connection", async () => {
    const mock = mockFetch({ payload: { ...CONNECTION, status: "revoked" } });
    const client = new ProxyHat({ apiKey: "ph_test" });
    const result = await client.connections.revoke("c-1");
    expect(result.status).toBe("revoked");
    expect(mock.mock.calls[0][0]).toMatch(/\/connections\/c-1$/);
    expect(mock.mock.calls[0][1].method).toBe("DELETE");
  });
});

describe("ProxyTestsResource", () => {
  it("creates a test from a descriptor request without an idempotency key", async () => {
    const mock = mockFetch({ payload: OPERATION }, 201);
    const client = new ProxyHat({ apiKey: "ph_test" });
    const target: ProxyDescriptorInput = {
      sub_user_uuid: "u-1",
      protocol: "http",
      connection_type: "mobile",
      location: { country: "us" },
    };
    expect(await client.proxy_tests.create(target)).toEqual(OPERATION);
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual(target);
  });

  it("sends the key and budget in the body and accepts cached and replayed results", async () => {
    const client = new ProxyHat({ apiKey: "ph_test" });
    const input: ProxyTestInput = {
      connection_id: "c-1",
      mode: "summary",
      idempotency_key: "test-1",
      budget: { max_attempts: 1, max_payload_bytes: 2048 },
    };
    const mock = mockFetch({ payload: { ...OPERATION, cached: true, age_seconds: 10 } });
    const result = await client.proxy_tests.create(input);
    expect(result.cached).toBe(true);
    expect(result.age_seconds).toBe(10);
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual(input);

    mockFetch({ payload: { ...OPERATION, replayed: true } });
    expect((await client.proxy_tests.create(input)).replayed).toBe(true);
  });

  it("reads a failed operation without throwing", async () => {
    const payload = { ...OPERATION, status: "failed", observed: null, error: { code: "timeout", message: "Timeout" } };
    const mock = mockFetch({ payload });
    const client = new ProxyHat({ apiKey: "ph_test" });
    expect(await client.proxy_tests.get("op-1")).toEqual(payload);
    expect(mock.mock.calls[0][0]).toMatch(/\/proxy-tests\/op-1$/);
  });

  it.each([
    [409, "idempotency_conflict", APIError],
    [410, "connection_revoked", GoneError],
  ] as const)("preserves the code on HTTP %i", async (status, code, error) => {
    const body = { success: false, payload: null, code, description: "Test rejected" };
    mockFetch(body, status);
    const client = new ProxyHat({ apiKey: "ph_test" });
    const result = client.proxy_tests.create({ connection_id: "c-1", idempotency_key: "test-1" });
    await expect(result).rejects.toBeInstanceOf(error);
    await expect(result).rejects.toMatchObject({ statusCode: status, code, body });
  });
});

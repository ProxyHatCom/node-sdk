import { describe, it, expect, vi, beforeEach } from "vitest";
import { ProxyHat, VERSION } from "../src/client.js";
import { ProxyHatError, PermissionError, RateLimitError } from "../src/errors.js";

function res(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json", ...headers }),
    json: async () => body,
  };
}

beforeEach(() => vi.restoreAllMocks());

const mk = (opts: Record<string, unknown> = {}) =>
  new ProxyHat({ apiKey: "ph_test", retryBaseDelayMs: 1, ...opts });

describe("retry rules", () => {
  it("retries 429 on POST, honouring Retry-After", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(res({ message: "slow" }, 429, { "retry-after": "0" }))
      .mockResolvedValueOnce(res({ payload: { ok: 1 } }));
    vi.stubGlobal("fetch", f);
    await expect(mk().request("POST", "/x", { json: {} })).resolves.toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("retries 503 on GET", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(res({ message: "down" }, 503))
      .mockResolvedValueOnce(res({ payload: [] }));
    vi.stubGlobal("fetch", f);
    await mk().request("GET", "/x");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("does NOT retry 5xx on POST", async () => {
    const f = vi.fn().mockResolvedValue(res({ message: "down" }, 503));
    vi.stubGlobal("fetch", f);
    await expect(mk().request("POST", "/x", { json: {} })).rejects.toBeInstanceOf(ProxyHatError);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("does NOT retry a POST connection error", async () => {
    const f = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", f);
    await expect(mk().request("POST", "/x", { json: {} })).rejects.toBeDefined();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("retries a GET connection error", async () => {
    const f = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(res({ payload: [] }));
    vi.stubGlobal("fetch", f);
    await mk().request("GET", "/x");
    expect(f).toHaveBeenCalledTimes(2);
  });

  it("gives up after the configured number of retries", async () => {
    const f = vi.fn().mockResolvedValue(res({ message: "down" }, 502));
    vi.stubGlobal("fetch", f);
    await expect(mk({ retries: 3 }).request("GET", "/x")).rejects.toBeDefined();
    expect(f).toHaveBeenCalledTimes(4);
  });

  it("retries: 0 disables retrying", async () => {
    const f = vi.fn().mockResolvedValue(res({}, 429));
    vi.stubGlobal("fetch", f);
    await expect(mk({ retries: 0 }).request("GET", "/x")).rejects.toBeInstanceOf(RateLimitError);
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("headers and errors", () => {
  it("sends User-Agent proxyhat-node/<version>", async () => {
    const f = vi.fn().mockResolvedValue(res({ payload: [] }));
    vi.stubGlobal("fetch", f);
    await mk().request("GET", "/x");
    const headers = f.mock.calls[0][1].headers as Record<string, string>;
    expect(headers["User-Agent"]).toBe(`proxyhat-node/${VERSION}`);
    expect(VERSION).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("exposes `code` on payment business errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(res({ success: false, code: "ISP_DISCONTINUED", message: "gone" }, 422)),
    );
    try {
      await mk().request("POST", "/payments", { json: {} });
      expect.unreachable();
    } catch (e) {
      expect((e as ProxyHatError).code).toBe("ISP_DISCONTINUED");
      expect((e as ProxyHatError).message).toBe("gone");
    }
  });

  it("exposes requires_2fa on the 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(res({ message: "2FA verification required", requires_2fa: true }, 403)),
    );
    try {
      await mk().request("DELETE", "/sub-users/x");
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(PermissionError);
      expect((e as ProxyHatError).requires_2fa).toBe(true);
    }
  });

  it("unwraps flat analytics bodies and payload envelopes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(res({ labels: ["a"], data: [1] })));
    expect(await mk().request("POST", "/traffic", { json: {} })).toEqual({ labels: ["a"], data: [1] });
  });

  it("sends Idempotency-Key for reseller orders", async () => {
    const f = vi.fn().mockResolvedValue(res({ payload: { id: "o" } }));
    vi.stubGlobal("fetch", f);
    await mk().reseller.orders.create({ plan_id: "p", quantity: 1, idempotency_key: "abc" });
    const headers = f.mock.calls[0][1].headers as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBe("abc");
  });
});

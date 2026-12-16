import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ProxyHat } from "../src/client.js";
import { ProxyHatError, RateLimitError, TimeoutError } from "../src/errors.js";

function res(
  body: unknown,
  status = 200,
  headers: Record<string, string> = { "content-type": "application/json" },
) {
  const cancel = vi.fn(async () => undefined);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => body,
    body: { cancel },
    cancel,
  };
}

beforeEach(() => vi.restoreAllMocks());
afterEach(() => vi.unstubAllGlobals());

const mk = (opts: Record<string, unknown> = {}) =>
  new ProxyHat({ apiKey: "ph_test", retryBaseDelayMs: 1, ...opts });

describe("path parameters", () => {
  it("encodes '../api-keys/1' so it cannot escape the segment", async () => {
    const f = vi.fn().mockResolvedValue(res({ payload: {} }));
    vi.stubGlobal("fetch", f);
    await mk().sub_users.get("../api-keys/1");
    const url = String(f.mock.calls[0][0]);
    expect(url).toBe("https://api.proxyhat.com/v1/sub-users/..%2Fapi-keys%2F1");
    expect(new URL(url).pathname).not.toBe("/v1/api-keys/1");
  });

  it("encodes ids in payments and reseller paths", async () => {
    const f = vi.fn().mockResolvedValue(res({ data: {} }));
    vi.stubGlobal("fetch", f);
    await mk().payments.check("a/b?x=1");
    expect(String(f.mock.calls[0][0])).toBe(
      "https://api.proxyhat.com/v1/payments/a%2Fb%3Fx%3D1/check",
    );
  });

  it("rejects '..', '.' and empty segments", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    await expect(mk().sub_users.get("..")).rejects.toBeInstanceOf(ProxyHatError);
    await expect(mk().sub_users.get(".")).rejects.toBeInstanceOf(ProxyHatError);
    await expect(mk().sub_users.get("")).rejects.toBeInstanceOf(ProxyHatError);
    expect(f).not.toHaveBeenCalled();
  });
});

describe("response bodies are released", () => {
  it("cancels a non-JSON final error body before throwing", async () => {
    const r = res("<html>", 502, { "content-type": "text/html" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(r));
    await expect(mk({ retries: 0 }).request("GET", "/x")).rejects.toBeInstanceOf(ProxyHatError);
    expect(r.cancel).toHaveBeenCalledTimes(1);
  });

  it("cancels a 2xx body that is not JSON", async () => {
    const r = res("ok", 200, { "content-type": "text/plain" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(r));
    await mk().request("GET", "/x");
    expect(r.cancel).toHaveBeenCalledTimes(1);
  });

  it("keeps the body of a raw download", async () => {
    const r = res("pdf", 200, { "content-type": "application/pdf" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(r));
    await mk().requestRaw("GET", "/x");
    expect(r.cancel).not.toHaveBeenCalled();
  });
});

describe("Retry-After cap", () => {
  it("does not sleep out a Retry-After over 60 s: throws RateLimitError at once", async () => {
    const f = vi.fn().mockResolvedValue(res({ message: "slow" }, 429, {
      "content-type": "application/json",
      "retry-after": "3600",
    }));
    vi.stubGlobal("fetch", f);
    const err = await mk().request("POST", "/x", { json: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect((err as RateLimitError).retryAfter).toBe(3600);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it("still retries a short Retry-After", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(res({ message: "slow" }, 429, {
        "content-type": "application/json",
        "retry-after": "0",
      }))
      .mockResolvedValueOnce(res({ payload: { ok: 1 } }));
    vi.stubGlobal("fetch", f);
    await expect(mk().request("POST", "/x", { json: {} })).resolves.toEqual({ ok: 1 });
    expect(f).toHaveBeenCalledTimes(2);
  });
});

describe("timeout", () => {
  it("wraps our own abort in TimeoutError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((_u: string, init: { signal: AbortSignal }) =>
        new Promise((_res, rej) => {
          init.signal.addEventListener("abort", () =>
            rej(Object.assign(new Error("aborted"), { name: "AbortError" })),
          );
        }),
      ),
    );
    const err = await mk({ timeout: 10, retries: 0 }).request("POST", "/x", { json: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(TimeoutError);
    expect(err).toBeInstanceOf(ProxyHatError);
  });
});

describe("connectionUrl with an explicit sub-user", () => {
  const base = {
    uuid: "u1",
    name: "n1",
    proxy_username: "abc",
    proxy_password: "pw",
    traffic_limit: 100,
    used_traffic: 1,
    suspended_at: null,
    lifecycle_status: "active",
  };
  const run = async (over: Record<string, unknown>) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(res({ payload: [{ ...base, ...over }] })));
    return mk().connectionUrl({ subUser: "u1" });
  };

  it("accepts a usable one", async () => {
    expect(await run({})).toContain("abc-country-any");
  });

  it.each([
    [{ suspended_at: "2026-01-01" }, /suspended/],
    [{ provisioning: true }, /provisioning/],
    [{ lifecycle_status: "terminated" }, /not active/],
    [{ traffic_limit: 0 }, /cut off/],
    [{ used_traffic: 100 }, /exhausted/],
  ])("rejects %j", async (over, re) => {
    const err = await run(over as Record<string, unknown>).catch((e) => e);
    expect(err).toBeInstanceOf(ProxyHatError);
    expect((err as Error).message).toMatch(re);
  });

  it("says plainly when nothing matches", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(res({ payload: [base] })));
    await expect(mk().connectionUrl({ subUser: "nope" })).rejects.toThrow(/No sub-user matched/);
  });
});

import { describe, it, expect } from "vitest";
import { ProxyHat } from "../src/client.js";
import { gb, mb, toGb } from "../src/units.js";

describe("units", () => {
  it("gb() is decimal: 1 GB = 10^9 bytes, never 1024^3", () => {
    expect(gb(1)).toBe(1_000_000_000);
    expect(gb(5)).toBe(5_000_000_000);
    expect(gb(0.5)).toBe(500_000_000);
    expect(gb(1)).not.toBe(1024 ** 3);
  });

  it("mb() and toGb() round-trip", () => {
    expect(mb(250)).toBe(250_000_000);
    expect(toGb(gb(3))).toBe(3);
  });
});

describe("payments.create typing", () => {
  it("requires cryptocurrency_code for the crypto gate (compile-time)", () => {
    const c = new ProxyHat({ apiKey: "k" });
    // @ts-expect-error cryptocurrency_code is required when gate is "crypto"
    const bad = () => c.payments.create({ type: "regular", plan_id: "p", gate: "crypto" });
    const ok = () => c.payments.create({ type: "regular", plan_id: "p", gate: "card" });
    expect(typeof bad).toBe("function");
    expect(typeof ok).toBe("function");
  });
});

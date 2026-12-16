import { describe, it, expect } from "vitest";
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

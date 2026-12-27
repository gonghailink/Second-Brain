import { describe, it, expect } from "vitest";
import { graceMs } from "../../src/lib/ai";
import type { Env } from "../../src/env";

const env = (v?: string) => ({ VECTORIZE_GRACE_MS: v } as unknown as Env);

describe("graceMs()", () => {
  it("honours an explicit zero and a clean positive integer", () => {
    expect(graceMs(env("0"))).toBe(0);
    expect(graceMs(env("60000"))).toBe(60000);
    expect(graceMs(env(" 60000 "))).toBe(60000);
  });

  it("falls back to the default for unset, blank, negative or malformed values", () => {
    expect(graceMs(env(undefined))).toBe(300000);
    expect(graceMs(env(""))).toBe(300000);
    expect(graceMs(env("-1"))).toBe(300000);
    expect(graceMs(env("60000ms"))).toBe(300000);
    expect(graceMs(env("1.5"))).toBe(300000);
    expect(graceMs(env("soon"))).toBe(300000);
  });

  it("falls back to the default for oversized or non-decimal values (body19)", () => {
    expect(graceMs(env("3600000"))).toBe(3600000);
    expect(graceMs(env("3600001"))).toBe(300000);
    expect(graceMs(env("300000000"))).toBe(300000);
    expect(graceMs(env("99999999999999999999"))).toBe(300000);
    expect(graceMs(env("1e6"))).toBe(300000);
    expect(graceMs(env("0x10"))).toBe(300000);
    expect(graceMs(env("+60000"))).toBe(300000);
  });
});

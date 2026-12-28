import { describe, expect, it } from "vitest";
import { planCockpitBodyTypography } from "../../src/lib/cockpit-body-typography-core";

describe("cockpit body typography own face", () => {
  it("inherited density/strokeWidth do not impersonate", () => {
    const r = planCockpitBodyTypography(
      Object.create({ density: "basic", strokeWidth: 1.9 }));
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.stroke_width).toBe(1.15);
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "density",
      { value: "basic", enumerable: false });
    expect(planCockpitBodyTypography(hidden as never).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected, getter never called", () => {
    let calls = 0;
    const acc: Record<string, unknown> = {};
    Object.defineProperty(acc, "density",
      { enumerable: true, get() { calls++; return "basic"; } });
    for (const bad of [
      { sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, [],
    ]) {
      const r = planCockpitBodyTypography(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toBe("invalid_body_typography_input");
      expect(JSON.stringify(r)).not.toContain("�");
    }
    expect(calls).toBe(0);
  });
  it("clean shape and present-undefined unchanged", () => {
    const r = planCockpitBodyTypography(
      { density: "basic", strokeWidth: undefined });
    if (!r.ok) throw new Error("expected ok");
    expect(r.stroke_width).toBe(1.5);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(planCockpitBodyTypography({ strokeWidth: 3 }).ok).toBe(false);
  });
});

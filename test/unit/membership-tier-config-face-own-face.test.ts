import { describe, expect, it } from "vitest";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";
import { planTierConfigFace } from "../../src/lib/membership-tier-config-face-core";

describe("membership tier config face own face", () => {
  it("inherited config does not impersonate stored config", () => {
    const inherited = Object.create(defaultTierConfig());
    inherited.a = 1; inherited.b = 2; inherited.c = 3; inherited.d = 4;
    const face = planTierConfigFace(inherited);
    expect(face.ok).toBe(false);
    expect(face.tiers).toEqual([]);
    expect(face.sellable).toBe(0);
    expect(face.price).toBeNull();
  });

  it("accessor fields never called and fail closed", () => {
    let calls = 0;
    const cfg = defaultTierConfig() as unknown as Record<string, unknown>;
    Object.defineProperty(cfg, "version", {
      enumerable: true,
      get() { calls++; return 0; },
    });
    const face = planTierConfigFace(cfg as never);
    expect(calls).toBe(0);
    expect(face.ok).toBe(false);
    expect(face.sellable).toBe(0);
  });

  it("clean producer shape still renders", () => {
    const face = planTierConfigFace(defaultTierConfig());
    expect(face.ok).toBe(true);
    expect(face.tiers).toHaveLength(4);
    expect(face.sellable).toBe(0);
    expect(face.price).toBeNull();
    expect(face.purchasable).toBe(false);
  });
});

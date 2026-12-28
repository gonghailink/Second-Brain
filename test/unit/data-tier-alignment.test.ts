import { describe, expect, it } from "vitest";
import { alignDataTier, FOUR_TO_LEGACY_THREE, LEGACY_THREE_TO_FOUR } from "../../src/lib/data-tier-alignment-core";

describe("data tier alignment T4", () => {
  it("four tiers map to legacy three, basic splits free/entry", () => {
    expect(FOUR_TO_LEGACY_THREE).toEqual({ free: "basic", entry: "basic", medium: "medium", advanced: "advanced" });
    expect(LEGACY_THREE_TO_FOUR.basic).toEqual(["free", "entry"]);
    for (const t of ["free", "medium", "advanced"]) {
      const r = alignDataTier({ four_tier: t });
      expect(r.ok && r.aligned).toBe(true);
      expect(r.ok && r.sellable).toBe(0);
    }
  });
  it("entry divergence named, never silently medium own-source", () => {
    const r = alignDataTier({ four_tier: "entry" });
    expect(r.ok && r.legacy_three_tier).toBe("basic");
    expect(r.ok && r.legacy_by_grants).toBe("medium");
    expect(r.ok && r.aligned).toBe(false);
    expect(r.ok && r.divergences.length).toBeGreaterThan(0);
    expect(r.ok && r.own_source).toBe(false);
    expect(r.ok && r.platform_data).toBe(true);
  });
  it("unknown/inherited fail closed, getter never called", () => {
    expect(alignDataTier({ four_tier: "vip" }).ok).toBe(false);
    const proto = { four_tier: "advanced" };
    expect(alignDataTier(Object.create(proto)).ok).toBe(false);
    let calls = 0;
    const evil = {};
    Object.defineProperty(evil, "four_tier", { enumerable: true, get() { calls++; return "advanced"; } });
    expect(alignDataTier(evil).ok).toBe(false);
    expect(calls).toBe(0);
  });
  it("prototype names cannot impersonate a tier, never throws", () => {
    for (const name of ["toString", "constructor", "__proto__", "hasOwnProperty", "valueOf"]) {
      const r = alignDataTier({ four_tier: name });
      expect(r.ok).toBe(false);
      expect(!r.ok && r.reason).toBe("unknown_four_tier");
      expect(r.sellable).toBe(0);
    }
    // Real tiers still align after the own-key gate.
    expect(alignDataTier({ four_tier: "advanced" }).ok).toBe(true);
  });
});

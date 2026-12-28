import { describe, expect, it } from "vitest";
import {
  bodyStardustField, currentBodyStardustClaim,
  planCockpitBodyStardust, planCockpitBodyStardustStrict,
  validateBodyStardustClaim,
} from "../../src/lib/cockpit-body-stardust-core";

describe("cockpit body stardust own face", () => {
  it("inherited opts do not impersonate; hidden rejected", () => {
    const inherited = Object.create(
      { density: "basic", motion: false, reducedMotion: true, seed: "x" });
    const r = planCockpitBodyStardust(inherited);
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.density).toBe("luxury"); expect(r.magnet_enabled).toBe(true); }
    const hidden = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitBodyStardust(hidden as never).ok).toBe(false);
    const strictInherited = Object.create({ reducedMotion: true, count: 1 });
    const s = planCockpitBodyStardustStrict(strictInherited);
    expect(s.ok).toBe(true);
    if (s.ok) { expect(s.claim.enabled).toBe(true); expect(s.claim.count).toBe(180); }
  });
  it("ghost/symbol/accessor/null/array named reject, getter zero calls", () => {
    let calls = 0;
    const acc = {};
    Object.defineProperty(acc, "density",
      { enumerable: true, get() { calls++; return "basic"; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("s")]: 1 }, acc, null, []]) {
      const r = planCockpitBodyStardust(bad as never);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.reason).toBe("invalid_body_stardust_input");
      expect(planCockpitBodyStardustStrict(bad as never).ok).toBe(false);
    }
    expect(calls).toBe(0);
    const dirtySeed = planCockpitBodyStardust({ seed: "\uD800" });
    expect(dirtySeed.ok).toBe(false);
    expect(JSON.stringify(dirtySeed)).not.toContain("\uFFFD");
    expect(planCockpitBodyStardust({ seed: "星\u{1F600}" }).ok).toBe(true);
    expect(planCockpitBodyStardust(
      { density: undefined, motion: undefined }).ok).toBe(true);
  });
  it("inherited/accessor claim rejected; field uses snapshot, clean ok", () => {
    const base = currentBodyStardustClaim();
    const inherited = Object.create(base);
    expect(validateBodyStardustClaim(inherited).ok).toBe(false);
    expect(bodyStardustField(inherited)).toEqual([]);
    let calls = 0;
    const acc = { ...base };
    Object.defineProperty(acc, "facade_ready",
      { enumerable: true, get() { calls++; return false; } });
    expect(validateBodyStardustClaim(acc).ok).toBe(false);
    expect(bodyStardustField(acc)).toEqual([]);
    expect(calls).toBe(0);
    expect(validateBodyStardustClaim(base).ok).toBe(true);
    expect(bodyStardustField(base, "星\u{1F600}").length).toBe(base.count);
    expect(bodyStardustField(base, "x".repeat(129))).toEqual([]);
    expect(bodyStardustField(base, "\uD800")).toEqual([]);
  });
});

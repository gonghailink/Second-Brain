import { describe, expect, it } from "vitest";
import { planCockpitEmptyNebula } from "../../src/lib/cockpit-empty-nebula-core";

describe("cockpit empty nebula own face", () => {
  it("inherited fields do not impersonate; hidden rejects", () => {
    const inherited: any = Object.create({
      face: "orders", count: 9, motion: false, reducedMotion: true, seed: "x",
    });
    const r: any = planCockpitEmptyNebula(inherited);
    expect(r.ok).toBe(true);
    expect(r.face).toBe("skill_center");
    expect(r.count).toBe(0);
    expect(r.show_empty).toBe(true);
    expect(r.motion_enabled).toBe(true);
    expect(r.sellable).toBe(0);
    const hidden: any = {};
    Object.defineProperty(hidden, "count", { value: 9, enumerable: false });
    expect(planCockpitEmptyNebula(hidden)).toMatchObject({
      ok: false, reason: "invalid_empty_nebula_input", sellable: 0,
    });
  });

  it("ghost/symbol/accessor/null/array reject, getter never called", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "motion", {
      enumerable: true, get() { calls++; return false; },
    });
    for (const bad of [{ sellable: 1 }, { [Symbol("s")]: 1 }, acc, null, []] as any[]) {
      expect(planCockpitEmptyNebula(bad)).toMatchObject({
        ok: false, reason: "invalid_empty_nebula_input", sellable: 0, purchasable: false,
      });
    }
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitEmptyNebula({ seed: "\uD800" } as any)))
      .not.toContain("\uFFFD");
    expect(planCockpitEmptyNebula({ seed: "\uD800" } as any)).toMatchObject({
      ok: false, reason: "seed_must_be_clean_string", sellable: 0,
    });
  });

  it("clean shape and present-undefined keep working", () => {
    const r: any = planCockpitEmptyNebula({
      face: "orders", count: undefined, motion: undefined,
      reducedMotion: undefined, seed: undefined,
    } as any);
    expect(r.ok).toBe(true);
    expect(r.show_empty).toBe(true);
    expect(r.star_count).toBe(90);
    expect(r.sellable).toBe(0);
    expect(planCockpitEmptyNebula({ face: "nope" as never })).toMatchObject({
      ok: false, reason: "unknown_face", sellable: 0,
    });
    expect(planCockpitEmptyNebula({ count: -1 })).toMatchObject({
      ok: false, reason: "count_must_be_nonnegative_integer", sellable: 0,
    });
  });
});

import { describe, expect, it } from "vitest";
import {
  currentFiveCentersClaim,
  fiveCentersLayout,
  planCockpitFiveCenters,
  validateFiveCentersClaim,
} from "../../src/lib/cockpit-five-centers-core";

const good = () => structuredClone(currentFiveCentersClaim());

describe("cockpit-five-centers-core strict validation", () => {
  it("current claim passes, one column is five rows", () => {
    expect(validateFiveCentersClaim(good()).ok).toBe(true);
    expect(fiveCentersLayout(good())).toEqual([
      ["membership"], ["data"], ["task"], ["creation"], ["skill"],
    ]);
  });

  it("boundary columns/badge and locked pass", () => {
    const c = good();
    c.columns = 5;
    c.centers[0].badge_count = 999;
    c.centers[4].locked = true;
    expect(validateFiveCentersClaim(c).ok).toBe(true);
    expect(fiveCentersLayout(c)).toEqual([
      ["membership", "data", "task", "creation", "skill"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 6, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateFiveCentersClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.centers[1].badge_count = bad as never;
      expect(validateFiveCentersClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean enabled/locked and unknown active center rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateFiveCentersClaim(a).ok).toBe(false);
    const b = good(); b.centers[0].locked = 0 as never;
    expect(validateFiveCentersClaim(b).ok).toBe(false);
    const c = good(); c.active_center = "matrix-social";
    expect(validateFiveCentersClaim(c).ok).toBe(false);
    const d = good(); d.active_center = "Membership";
    expect(validateFiveCentersClaim(d).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateFiveCentersClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateFiveCentersClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateFiveCentersClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateFiveCentersClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateFiveCentersClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateFiveCentersClaim(b).ok).toBe(false);
    const c = { ...good(), "acтive_center": "data" };
    expect(validateFiveCentersClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateFiveCentersClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateFiveCentersClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateFiveCentersClaim(f).ok).toBe(false);
  });

  it("center order/label/count and entry key set pinned", () => {
    const a = good();
    [a.centers[0], a.centers[1]] = [a.centers[1], a.centers[0]];
    expect(validateFiveCentersClaim(a).ok).toBe(false);
    const b = good(); b.centers[2].label_zh = "任务";
    expect(validateFiveCentersClaim(b).ok).toBe(false);
    const c = good(); c.centers = c.centers.slice(0, 4);
    expect(validateFiveCentersClaim(c).ok).toBe(false);
    const d = good();
    (d.centers[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateFiveCentersClaim(d).ok).toBe(false);
    const e = good(); e.centers = "data" as never;
    expect(validateFiveCentersClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, layout empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateFiveCentersClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(fiveCentersLayout(bad)).toEqual([]);
    }
    const c = good(); c.enabled = false;
    expect(validateFiveCentersClaim(c).ok).toBe(true);
    expect(fiveCentersLayout(c)).toEqual([]);
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitFiveCenters(
      { activeCenter: "skill", columns: 5 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.layout).toHaveLength(1);
    }
    expect(planCockpitFiveCenters({ columns: 6 }).ok).toBe(false);
    expect(planCockpitFiveCenters({ activeCenter: "nope" }).ok).toBe(false);
    expect(planCockpitFiveCenters(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitFiveCenters({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitFiveCenters({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import {
  currentSkeletonClaim,
  planCockpitSkeleton,
  skeletonLayout,
  validateSkeletonClaim,
} from "../../src/lib/cockpit-skeleton-core";

const good = () => JSON.parse(JSON.stringify(currentSkeletonClaim()));

describe("cockpit-skeleton-core", () => {
  it("current claim passes, layout one column five rows", () => {
    expect(validateSkeletonClaim(currentSkeletonClaim()).ok).toBe(true);
    expect(skeletonLayout(currentSkeletonClaim())).toEqual([
      ["brain"], ["bus"], ["panel"], ["membership"], ["organ"],
    ]);
  });

  it("columns boundary: 5 ok one row, 0/6/fraction/string rejected", () => {
    const c = good(); c.columns = 5;
    expect(validateSkeletonClaim(c).ok).toBe(true);
    expect(skeletonLayout(c)).toEqual([
      ["brain", "bus", "panel", "membership", "organ"],
    ]);
    for (const v of [0, 6, 1.5, "2", Number.NaN, Infinity, true]) {
      const bad = good(); bad.columns = v;
      expect(validateSkeletonClaim(bad).ok).toBe(false);
    }
  });

  it("brain unlit / active unlit piece rejected", () => {
    const c = good(); c.pieces[0].lit = false;
    expect(validateSkeletonClaim(c).defects).toContain("brain-must-be-lit");
    const d = good(); d.active_piece = "membership";
    expect(validateSkeletonClaim(d).defects)
      .toContain("active-piece-not-lit");
    const e = good(); e.active_piece = "panel";
    expect(validateSkeletonClaim(e).ok).toBe(true);
    const f = good(); f.active_piece = "Brain";
    expect(validateSkeletonClaim(f).ok).toBe(false);
  });

  it("piece order/label/count pinned", () => {
    const c = good();
    [c.pieces[1], c.pieces[2]] = [c.pieces[2], c.pieces[1]];
    expect(validateSkeletonClaim(c).ok).toBe(false);
    const d = good(); d.pieces[3].label_zh = "会员中心";
    expect(validateSkeletonClaim(d).ok).toBe(false);
    const e = good(); e.pieces.pop();
    expect(validateSkeletonClaim(e).ok).toBe(false);
    const f = good(); f.pieces[0].badge_count = 1000;
    expect(validateSkeletonClaim(f).ok).toBe(false);
    const g = good(); g.pieces[0].badge_count = "3";
    expect(validateSkeletonClaim(g).ok).toBe(false);
  });

  it("strict booleans and facade/accepted/purchasable/price pinned", () => {
    for (const [k, v] of [
      ["enabled", 1], ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", "null"],
    ] as const) {
      const c = good(); c[k] = v;
      expect(validateSkeletonClaim(c).ok).toBe(false);
    }
    const c = good(); c.pieces[0].lit = 1;
    expect(validateSkeletonClaim(c).ok).toBe(false);
  });

  it("exact key set: extra/missing/homoglyph/zero-width/fullwidth", () => {
    const c = good(); c.extra = 1;
    expect(validateSkeletonClaim(c).ok).toBe(false);
    const d = good(); delete d.columns;
    expect(validateSkeletonClaim(d).ok).toBe(false);
    const e = good(); e["acтive_piece"] = "brain"; // Cyrillic т
    expect(validateSkeletonClaim(e).ok).toBe(false);
    const f = good(); f["​columns"] = 1;
    expect(validateSkeletonClaim(f).ok).toBe(false);
    const g = good(); g["ｃolumns"] = 1; // fullwidth c
    expect(validateSkeletonClaim(g).ok).toBe(false);
    const h = good(); h.pieces[0]["liт"] = true;
    expect(validateSkeletonClaim(h).ok).toBe(false);
  });

  it("non-object fail-closed, disabled layout empty", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateSkeletonClaim(v).ok).toBe(false);
      expect(skeletonLayout(v)).toEqual([]);
    }
    const c = good(); c.enabled = false;
    expect(validateSkeletonClaim(c).ok).toBe(true);
    expect(skeletonLayout(c)).toEqual([]);
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitSkeleton({ activePiece: "bus", columns: 5 });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.price).toBeNull();
    expect(planCockpitSkeleton({ activePiece: "organ" }).ok).toBe(false);
    expect(planCockpitSkeleton({ columns: 9 }).ok).toBe(false);
    expect(planCockpitSkeleton(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    expect(planCockpitSkeleton({ bogus: 1 } as never).ok).toBe(false);
    const r = planCockpitSkeleton({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});

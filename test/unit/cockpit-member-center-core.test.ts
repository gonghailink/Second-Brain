import { describe, expect, it } from "vitest";
import {
  currentMemberCenterClaim,
  memberCenterLayout,
  memberCenterSummary,
  planCockpitMemberCenter,
  validateMemberCenterClaim,
} from "../../src/lib/cockpit-member-center-core";

const good = () => structuredClone(currentMemberCenterClaim());

describe("cockpit-member-center-core strict validation", () => {
  it("current claim passes, two columns layout and summary", () => {
    expect(validateMemberCenterClaim(good()).ok).toBe(true);
    expect(memberCenterLayout(good())).toEqual([
      ["free", "entry"], ["mid", "high"],
    ]);
    expect(memberCenterSummary(good())).toContain("当前免费");
  });

  it("boundary columns/badge and four cycles pass", () => {
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateMemberCenterClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4;
    c.tiers[3].badge_count = 999;
    expect(validateMemberCenterClaim(c).ok).toBe(true);
    expect(memberCenterLayout(c)).toEqual([
      ["free", "entry", "mid", "high"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateMemberCenterClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.tiers[1].badge_count = bad as never;
      expect(validateMemberCenterClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches and unknown tier/cycle rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateMemberCenterClaim(a).ok).toBe(false);
    const b = good(); b.show_upgrade_hint = "true" as never;
    expect(validateMemberCenterClaim(b).ok).toBe(false);
    const c = good(); c.tiers[0].locked = 0 as never;
    expect(validateMemberCenterClaim(c).ok).toBe(false);
    const d = good(); d.current_tier = "vip";
    expect(validateMemberCenterClaim(d).ok).toBe(false);
    const e = good(); e.current_tier = "Free";
    expect(validateMemberCenterClaim(e).ok).toBe(false);
    const f = good(); f.billing_cycle = "weekly";
    expect(validateMemberCenterClaim(f).ok).toBe(false);
  });

  it("free/current locked, non-configurable, outside-payment rejected", () => {
    const a = good(); a.tiers[0].locked = true;
    expect(validateMemberCenterClaim(a).defects)
      .toContain("free-tier-locked");
    const b = good(); b.current_tier = "mid";
    expect(validateMemberCenterClaim(b).defects)
      .toContain("current-tier-locked");
    const c = good(); c.tiers[2].configurable = false;
    expect(validateMemberCenterClaim(c).ok).toBe(false);
    const d = good(); d.membership_in_payment = false;
    expect(validateMemberCenterClaim(d).defects)
      .toContain("membership-not-in-payment");
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateMemberCenterClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateMemberCenterClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateMemberCenterClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateMemberCenterClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateMemberCenterClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateMemberCenterClaim(b).ok).toBe(false);
    const c = { ...good(), "currenт_tier": "mid" };
    expect(validateMemberCenterClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateMemberCenterClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateMemberCenterClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateMemberCenterClaim(f).ok).toBe(false);
  });

  it("tier order/label/count and entry key set pinned", () => {
    const a = good();
    [a.tiers[0], a.tiers[1]] = [a.tiers[1], a.tiers[0]];
    expect(validateMemberCenterClaim(a).ok).toBe(false);
    const b = good(); b.tiers[2].label_zh = "中级版";
    expect(validateMemberCenterClaim(b).ok).toBe(false);
    const c = good(); c.tiers = c.tiers.slice(0, 3);
    expect(validateMemberCenterClaim(c).ok).toBe(false);
    const d = good();
    (d.tiers[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateMemberCenterClaim(d).ok).toBe(false);
    const e = good(); e.tiers = "free" as never;
    expect(validateMemberCenterClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateMemberCenterClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(memberCenterLayout(bad)).toEqual([]);
      expect(memberCenterSummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateMemberCenterClaim(c).ok).toBe(true);
    expect(memberCenterLayout(c)).toEqual([]);
    expect(memberCenterSummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitMemberCenter(
      { currentTier: "mid", billingCycle: "monthly", columns: 4 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.layout).toHaveLength(1);
      expect(p.claim.tiers[2].locked).toBe(false);
    }
    expect(planCockpitMemberCenter({ columns: 5 }).ok).toBe(false);
    expect(planCockpitMemberCenter({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitMemberCenter({ billingCycle: "weekly" }).ok)
      .toBe(false);
    expect(planCockpitMemberCenter(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitMemberCenter({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitMemberCenter({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});

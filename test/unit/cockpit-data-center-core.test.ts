import { describe, expect, it } from "vitest";
import {
  currentDataCenterClaim,
  dataCenterLayout,
  dataCenterSummary,
  planCockpitDataCenter,
  validateDataCenterClaim,
} from "../../src/lib/cockpit-data-center-core";

const good = () => structuredClone(currentDataCenterClaim());

describe("cockpit-data-center-core strict validation", () => {
  it("current claim passes, desktop layout and empty summary", () => {
    expect(validateDataCenterClaim(good()).ok).toBe(true);
    expect(dataCenterLayout(good())).toEqual([
      ["overview"], ["sources"], ["knowledge-graph"], ["export"],
    ]);
    expect(dataCenterSummary(good())).toContain("暂无数据");
  });

  it("mobile two columns, hide locked, counts summary", () => {
    const c = good();
    c.columns = 2;
    c.show_locked = false;
    c.item_count = 128;
    c.source_count = 3;
    expect(validateDataCenterClaim(c).ok).toBe(true);
    expect(dataCenterLayout(c)).toEqual([["overview", "sources"]]);
    expect(dataCenterSummary(c)).toContain("128条");
    expect(dataCenterSummary(c)).toContain("3个数据源");
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateDataCenterClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 100000, 2.5, "3", true, null]) {
      const c = good(); c.item_count = bad as never;
      expect(validateDataCenterClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 1.5, "1", false]) {
      const c = good(); c.sections[0].badge_count = bad as never;
      expect(validateDataCenterClaim(c).ok).toBe(false);
    }
    const d = good(); d.source_count = 1;
    expect(validateDataCenterClaim(d).defects)
      .toContain("sources-without-items");
  });

  it("non-boolean flags, unknown/locked active section rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateDataCenterClaim(a).ok).toBe(false);
    const b = good(); b.show_locked = "true" as never;
    expect(validateDataCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections[0].locked = 0 as never;
    expect(validateDataCenterClaim(c).ok).toBe(false);
    const d = good(); d.active_section = "Overview";
    expect(validateDataCenterClaim(d).ok).toBe(false);
    const e = good(); e.active_section = "export";
    expect(validateDataCenterClaim(e).defects)
      .toContain("active-section-locked");
  });

  it("tier whitelist and locked-free impersonation rejected", () => {
    const a = good(); a.sections[2].tier_required = "free";
    expect(validateDataCenterClaim(a).ok).toBe(false);
    const b = good(); b.sections[0].tier_required = "vip";
    expect(validateDataCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections[3].tier_required = "high";
    expect(validateDataCenterClaim(c).ok).toBe(true);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateDataCenterClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateDataCenterClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateDataCenterClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateDataCenterClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.columns;
    expect(validateDataCenterClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateDataCenterClaim(b).ok).toBe(false);
    const c = { ...good(), "acтive_section": "sources" };
    expect(validateDataCenterClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateDataCenterClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateDataCenterClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateDataCenterClaim(f).ok).toBe(false);
  });

  it("section order/label/count and entry key set pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateDataCenterClaim(a).ok).toBe(false);
    const b = good(); b.sections[1].label_zh = "数据源头";
    expect(validateDataCenterClaim(b).ok).toBe(false);
    const c = good(); c.sections = c.sections.slice(0, 3);
    expect(validateDataCenterClaim(c).ok).toBe(false);
    const d = good();
    (d.sections[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateDataCenterClaim(d).ok).toBe(false);
    const e = good(); e.sections = "overview" as never;
    expect(validateDataCenterClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, layout/summary empty when disabled", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateDataCenterClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(dataCenterLayout(bad)).toEqual([]);
      expect(dataCenterSummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateDataCenterClaim(c).ok).toBe(true);
    expect(dataCenterLayout(c)).toEqual([]);
    expect(dataCenterSummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitDataCenter(
      { activeSection: "sources", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.layout).toHaveLength(2);
    }
    expect(planCockpitDataCenter({ columns: 3 }).ok).toBe(false);
    expect(planCockpitDataCenter({ activeSection: "export" }).ok)
      .toBe(false);
    expect(planCockpitDataCenter({ activeSection: "nope" }).ok)
      .toBe(false);
    expect(planCockpitDataCenter(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitDataCenter({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitDataCenter({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});

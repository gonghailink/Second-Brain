import { describe, expect, it } from "vitest";
import {
  currentDataToolsClaim,
  dataToolsLayout,
  planCockpitDataTools,
  validateDataToolsClaim,
} from "../../src/lib/cockpit-data-tools-core";

const good = () => structuredClone(currentDataToolsClaim());

describe("cockpit-data-tools-core strict validation", () => {
  it("current claim passes, desktop layout is six rows of one", () => {
    expect(validateDataToolsClaim(good()).ok).toBe(true);
    expect(dataToolsLayout(good())).toEqual([
      ["chart-data"], ["semantic-search"], ["collection-sources"],
      ["knowledge-graph"], ["data-export"], ["api-access"],
    ]);
  });

  it("mobile two columns, boundary badge, hide-locked filters", () => {
    const c = good();
    c.columns = 2;
    c.tools[0].badge_count = 999;
    expect(validateDataToolsClaim(c).ok).toBe(true);
    expect(dataToolsLayout(c)).toEqual([
      ["chart-data", "semantic-search"],
      ["collection-sources", "knowledge-graph"],
      ["data-export", "api-access"],
    ]);
    const d = good();
    d.show_locked = false;
    expect(dataToolsLayout(d)).toEqual([
      ["chart-data"], ["semantic-search"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateDataToolsClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true, null]) {
      const c = good(); c.tools[1].badge_count = bad as never;
      expect(validateDataToolsClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean flags, unknown active tool, locked active rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateDataToolsClaim(a).ok).toBe(false);
    const b = good(); b.show_locked = 0 as never;
    expect(validateDataToolsClaim(b).ok).toBe(false);
    const c = good(); c.tools[0].locked = 0 as never;
    expect(validateDataToolsClaim(c).ok).toBe(false);
    const d = good(); d.active_tool = "matrix-social";
    expect(validateDataToolsClaim(d).ok).toBe(false);
    const e = good(); e.active_tool = "Chart-Data";
    expect(validateDataToolsClaim(e).ok).toBe(false);
    const f = good(); f.active_tool = "api-access";
    expect(validateDataToolsClaim(f).defects)
      .toContain("active-tool-locked");
  });

  it("tier whitelist and locked-free impersonation rejected", () => {
    const a = good(); a.tools[2].tier_required = "vip";
    expect(validateDataToolsClaim(a).ok).toBe(false);
    const b = good(); b.tools[2].tier_required = "free";
    expect(validateDataToolsClaim(b).defects)
      .toContain("locked-free-tier:2");
    const c = good(); c.tools[5].tier_required = "HIGH";
    expect(validateDataToolsClaim(c).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateDataToolsClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateDataToolsClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true;
    expect(validateDataToolsClaim(c).ok).toBe(false);
    for (const bad of [0, 9.9, false, "null", undefined]) {
      const d = good(); d.price = bad as never;
      expect(validateDataToolsClaim(d).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.columns;
    expect(validateDataToolsClaim(a).ok).toBe(false);
    const b = { ...good(), extra: 1 };
    expect(validateDataToolsClaim(b).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 enabled 里的 t 形近键
    const c = { ...good(), "еnabled": true };
    expect(validateDataToolsClaim(c).ok).toBe(false);
    const d = { ...good(), "enabled​": true };
    expect(validateDataToolsClaim(d).ok).toBe(false);
    const e = { ...good(), "ｅｎａｂｌｅｄ": true };
    expect(validateDataToolsClaim(e).ok).toBe(false);
    const f = good();
    (f.tools[0] as unknown as Record<string, unknown>).price = 1;
    expect(validateDataToolsClaim(f).ok).toBe(false);
  });

  it("tool order/labels/count pinned", () => {
    const a = good();
    [a.tools[0], a.tools[1]] = [a.tools[1], a.tools[0]];
    expect(validateDataToolsClaim(a).ok).toBe(false);
    const b = good(); b.tools[2].label_zh = "采集";
    expect(validateDataToolsClaim(b).ok).toBe(false);
    const c = good(); c.tools = c.tools.slice(0, 5);
    expect(validateDataToolsClaim(c).ok).toBe(false);
  });

  it("non-object fail-closed, disabled layout empty", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      expect(validateDataToolsClaim(bad).ok).toBe(false);
      expect(dataToolsLayout(bad)).toEqual([]);
    }
    const c = good(); c.enabled = false;
    expect(validateDataToolsClaim(c).ok).toBe(true);
    expect(dataToolsLayout(c)).toEqual([]);
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitDataTools({ columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.layout).toHaveLength(3);
    expect(planCockpitDataTools({ activeTool: "api-access" }).ok)
      .toBe(false);
    expect(planCockpitDataTools({ columns: 3 }).ok).toBe(false);
    expect(planCockpitDataTools(
      { bogus: 1 } as never).ok).toBe(false);
    const r = planCockpitDataTools({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.price).toBeNull();
      expect(r.purchasable).toBe(false);
    }
  });
});

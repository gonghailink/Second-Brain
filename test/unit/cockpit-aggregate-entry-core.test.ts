import { describe, expect, it } from "vitest";
import {
  AGGREGATE_ENTRY_LABELS_ZH,
  AGGREGATE_ENTRY_SECTION_IDS,
  aggregateEntryLayout,
  aggregateEntrySummary,
  currentAggregateEntryClaim,
  planCockpitAggregateEntry,
  validateAggregateEntryClaim,
} from "../../src/lib/cockpit-aggregate-entry-core";

const clone = () => structuredClone(currentAggregateEntryClaim()) as any;
const bad = (mut: (c: any) => void) => {
  const c = clone(); mut(c);
  expect(validateAggregateEntryClaim(c).ok).toBe(false);
};

describe("cockpit-aggregate-entry-core", () => {
  it("current guest claim valid, layout and summary", () => {
    const c = currentAggregateEntryClaim();
    expect(validateAggregateEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(aggregateEntryLayout(c)).toHaveLength(4);
    expect(aggregateEntrySummary(c)).toContain("采集未开通");
    expect(c.facade_ready).toBe(false);
    expect(c.accepted).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks only desensitized section", () => {
    const c = planCockpitAggregateEntry({ signedIn: true, columns: 2 });
    expect(validateAggregateEntryClaim(c).ok).toBe(true);
    expect(c.sections.map((s) => s.locked)).toEqual([false, false, true, true]);
    expect(aggregateEntryLayout(c)).toHaveLength(2);
    expect(aggregateEntrySummary(c)).toContain("最小队列");
  });

  it("boundaries: columns, badge, min cohort", () => {
    bad((c) => { c.columns = 0; });
    bad((c) => { c.columns = 5; });
    bad((c) => { c.min_cohort_size = 4; });
    bad((c) => { c.min_cohort_size = 1001; });
    const ok = planCockpitAggregateEntry({ minCohortSize: 5 });
    expect(validateAggregateEntryClaim(ok).ok).toBe(true);
    bad((c) => { c.sections[0].badge_count = 1000; c.total_badge = 1000; });
  });

  it("impersonated numbers and non-booleans rejected", () => {
    for (const v of ["1", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      bad((c) => { c.columns = v; });
      bad((c) => { c.cohort_count = v; });
    }
    bad((c) => { c.enabled = "true"; });
    bad((c) => { c.sections[0].locked = 0; });
  });

  it("pinned guards: oauth, read scope, consent, desensitized, min cohort", () => {
    bad((c) => { c.primary_method = "token"; });
    bad((c) => { c.scope = "mcp:write"; });
    bad((c) => { c.write_scope_enabled = true; });
    bad((c) => { c.credential_in_chat = true; });
    bad((c) => { c.consent_required = false; });
    bad((c) => { c.desensitized_only = false; });
    bad((c) => { c.min_cohort_enforced = false; });
    bad((c) => { c.blanket_consent = true; });
    bad((c) => { c.default_off = false; });
    bad((c) => { c.raw_data_sold = true; });
    bad((c) => { c.raw_data_screened = true; });
    bad((c) => { c.admin_sees_raw = true; });
    bad((c) => { c.recovery_window_days = 7; });
  });

  it("not-opened collection: no cohorts, categories, partners, withdraw", () => {
    bad((c) => { c.aggregate_collection_opened = true; });
    bad((c) => { c.sharing_opened = true; });
    bad((c) => { c.cohort_count = 1; });
    bad((c) => { c.aggregated_category_count = 1; c.category_count = 1; });
    bad((c) => { c.partner_count = 1; });
    bad((c) => { c.withdraw_available = true; });
    bad((c) => { c.category_count = 1; c.aggregated_category_count = 2; });
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    bad((c) => { c.facade_ready = true; });
    bad((c) => { c.accepted = true; });
    bad((c) => { c.purchasable = true; });
    bad((c) => { c.price = 0; });
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    bad((c) => { delete c.enabled; });
    bad((c) => { c.extra = 1; });
    bad((c) => { c["accep\u0442ed"] = false; }); // Cyrillic т
    bad((c) => { c["accep\u200bted"] = false; });
    bad((c) => { c["ａccepted"] = false; });
    bad((c) => { c[Symbol("x")] = 1; });
    bad((c) => { c.sections[0]["badge_coun\u0442"] = 0; });
    bad((c) => { delete c.sections[0].locked; });
  });

  it("section order/labels/badge sum and locked active pinned", () => {
    expect(AGGREGATE_ENTRY_SECTION_IDS).toEqual([
      "aggregate-overview", "desensitized-aggregate",
      "industry-data", "aggregate-records",
    ]);
    expect(Object.values(AGGREGATE_ENTRY_LABELS_ZH)).toEqual([
      "聚合总览", "脱敏聚合", "行业数据", "聚合记录",
    ]);
    bad((c) => { c.sections.reverse(); });
    bad((c) => { c.sections[0].label_zh = "总览"; });
    bad((c) => { c.sections[0].badge_count = 1; });
    bad((c) => { c.sections[0].locked = true; });
    bad((c) => { c.sections[2].locked = false; });
    bad((c) => { c.sections[3].locked = false; });
    bad((c) => { c.active_section = "industry-data"; });
    bad((c) => { c.active_section = "unknown"; });
    bad((c) => { c.sections.pop(); });
  });

  it("guest impersonation and non-object fail-closed, disabled empty", () => {
    bad((c) => {
      c.active_section = "desensitized-aggregate";
      c.sections[1].locked = false;
    });
    for (const v of [null, undefined, 1, "x", []]) {
      expect(validateAggregateEntryClaim(v).ok).toBe(false);
    }
    const off = planCockpitAggregateEntry({ reducedMotion: true });
    expect(validateAggregateEntryClaim(off).ok).toBe(true);
    expect(aggregateEntryLayout(off)).toEqual([]);
    expect(aggregateEntrySummary(off)).toBe("");
  });

  it("plan opts strict, guest plan does not unlock", () => {
    expect(() => planCockpitAggregateEntry({ nope: 1 } as any)).toThrow();
    expect(() => planCockpitAggregateEntry(
      { ["signed\u200bIn"]: true } as any)).toThrow();
    expect(() => planCockpitAggregateEntry({ minCohortSize: 4 })).toThrow();
    expect(() => planCockpitAggregateEntry({ columns: 9 })).toThrow();
    const guest = planCockpitAggregateEntry({});
    expect(guest.sections.map((s) => s.locked))
      .toEqual([false, true, true, true]);
  });
});

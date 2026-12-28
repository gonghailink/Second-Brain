import { describe, expect, it } from "vitest";
import {
  INDUSTRY_DATA_LABELS_ZH,
  INDUSTRY_DATA_SECTION_IDS,
  currentIndustryDataClaim,
  industryDataLayout,
  industryDataSummary,
  planCockpitIndustryData,
  validateIndustryDataClaim,
} from "../../src/lib/cockpit-industry-data-core";

const clone = () => structuredClone(currentIndustryDataClaim()) as any;
const bad = (mut: (c: any) => void) => {
  const c = clone(); mut(c);
  expect(validateIndustryDataClaim(c).ok).toBe(false);
};

describe("cockpit-industry-data-core", () => {
  it("current guest claim valid, layout and summary", () => {
    const c = currentIndustryDataClaim();
    expect(validateIndustryDataClaim(c)).toEqual({
      ok: true, facade_ready: false, defects: [], sellable: 0,
    });
    expect(industryDataLayout(c)).toHaveLength(4);
    expect(industryDataSummary(c)).toContain("未开通未开卖");
    expect(c.facade_ready).toBe(false);
    expect(c.accepted).toBe(false);
    expect(c.purchasable).toBe(false);
    expect(c.price).toBeNull();
  });

  it("signed-in plan unlocks categories only, reports/subscription stay locked", () => {
    const c = planCockpitIndustryData({ signedIn: true, columns: 2 });
    expect(validateIndustryDataClaim(c).ok).toBe(true);
    expect(c.sections.map((s) => s.locked)).toEqual([false, false, true, true]);
    expect(industryDataLayout(c)).toHaveLength(2);
    expect(industryDataSummary(c)).toContain("已登录");
  });

  it("boundaries: columns, badge, min cohort, recovery", () => {
    bad((c) => { c.columns = 0; });
    bad((c) => { c.columns = 5; });
    bad((c) => { c.min_cohort_size = 4; });
    bad((c) => { c.min_cohort_size = 1001; });
    bad((c) => { c.recovery_window_days = 29; });
    const ok = planCockpitIndustryData({ minCohortSize: 5, columns: 4 });
    expect(validateIndustryDataClaim(ok).ok).toBe(true);
  });

  it("impersonated numbers and non-booleans rejected", () => {
    bad((c) => { c.category_count = "3"; });
    bad((c) => { c.report_count = Number.NaN; });
    bad((c) => { c.columns = 1.5; });
    bad((c) => { c.subscriber_count = true; });
    bad((c) => { c.enabled = "true"; });
    bad((c) => { c.industry_data_opened = 0; });
  });

  it("pinned guards: oauth, read scope, raw data, consent, strategist API", () => {
    bad((c) => { c.primary_method = "token"; });
    bad((c) => { c.scope = "mcp:write"; });
    bad((c) => { c.write_scope_enabled = true; });
    bad((c) => { c.credential_in_chat = true; });
    bad((c) => { c.raw_data_sold = true; });
    bad((c) => { c.raw_data_screened = true; });
    bad((c) => { c.admin_sees_raw = true; });
    bad((c) => { c.blanket_consent = true; });
    bad((c) => { c.default_off = false; });
    bad((c) => { c.strategist_api_sold = true; });
  });

  it("not opened: zero published/reports/partners/subscribers", () => {
    bad((c) => { c.industry_data_opened = true; });
    bad((c) => { c.report_available = true; });
    bad((c) => { c.subscription_opened = true; });
    bad((c) => { c.published_category_count = 1; c.category_count = 1; });
    bad((c) => { c.report_count = 1; });
    bad((c) => { c.partner_count = 1; });
    bad((c) => { c.subscriber_count = 1; });
    bad((c) => { c.published_category_count = 2; c.category_count = 1; });
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    bad((c) => { c.facade_ready = true; });
    bad((c) => { c.accepted = true; });
    bad((c) => { c.purchasable = true; });
    bad((c) => { c.price = 0; });
    bad((c) => { c.price = "0"; });
  });

  it("exact keys: missing/extra/homoglyph/zero-width/fullwidth/symbol", () => {
    bad((c) => { delete c.scope; });
    bad((c) => { c.extra = 1; });
    bad((c) => { c["accep\u0442ed"] = false; });
    bad((c) => { c["accep\u200bted"] = false; });
    bad((c) => { c["ａccepted"] = false; });
    const c = clone(); c[Symbol("x")] = 1;
    expect(validateIndustryDataClaim(c).ok).toBe(false);
    bad((c2) => { c2.sections[0]["badge_coun\u0442"] = 0; });
  });

  it("section order, labels, badge sum, overview visible, reports locked", () => {
    expect(INDUSTRY_DATA_SECTION_IDS).toEqual([
      "industry-overview", "industry-categories",
      "industry-reports", "data-subscription",
    ]);
    expect(INDUSTRY_DATA_LABELS_ZH["industry-reports"]).toBe("行业报告");
    bad((c) => { c.sections.reverse(); });
    bad((c) => { c.sections[0].label_zh = "总览"; });
    bad((c) => { c.sections[0].locked = true; });
    bad((c) => { c.sections[2].locked = false; });
    bad((c) => { c.sections[3].locked = false; });
    bad((c) => { c.total_badge = 1; });
    bad((c) => { c.sections.pop(); });
  });

  it("guest cannot claim active locked section; non-object fail-closed; disabled empty", () => {
    bad((c) => { c.active_section = "industry-reports"; });
    bad((c) => { c.active_section = "unknown"; });
    for (const v of [null, undefined, 42, "x", []]) {
      expect(validateIndustryDataClaim(v).ok).toBe(false);
    }
    const off = planCockpitIndustryData({ reducedMotion: true });
    expect(industryDataLayout(off)).toEqual([]);
    expect(industryDataSummary(off)).toBe("");
  });

  it("plan opts strict, homoglyph plan key rejected", () => {
    expect(() => planCockpitIndustryData({ columns: 9 } as any)).toThrow();
    expect(() => planCockpitIndustryData({ minCohortSize: 1 } as any)).toThrow();
    expect(() => planCockpitIndustryData({ signedIn: "yes" } as any)).toThrow();
    expect(() => planCockpitIndustryData({ ["signed\u200bIn"]: true } as any)).toThrow();
    expect(validateIndustryDataClaim(planCockpitIndustryData()).ok).toBe(true);
  });
});

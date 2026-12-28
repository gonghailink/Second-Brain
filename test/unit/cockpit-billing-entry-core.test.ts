import { describe, expect, it } from "vitest";
import {
  BILLING_CYCLES,
  BILLING_STEP_IDS,
  BILLING_TIER_IDS,
  billingEntryLayout,
  billingEntrySummary,
  currentBillingEntryClaim,
  planCockpitBillingEntry,
  validateBillingEntryClaim,
} from "../../src/lib/cockpit-billing-entry-core";

const clone = () => structuredClone(currentBillingEntryClaim());

describe("cockpit billing entry core", () => {
  it("当前声明合法, 布局只排可用步, 摘要明标未开通", () => {
    const c = currentBillingEntryClaim();
    expect(validateBillingEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, purchasable: false,
      defects: [],
    });
    expect(billingEntryLayout(c)).toEqual([["choose-plan", "confirm-cycle"]]);
    expect(billingEntrySummary(c)).toContain("收款未开通");
    expect(c.price).toBeNull();
  });

  it("四档四周期四步逐一与大小写敏感", () => {
    for (const t of BILLING_TIER_IDS) {
      const c = clone(); c.current_tier = t;
      expect(validateBillingEntryClaim(c).ok).toBe(true);
    }
    for (const cy of BILLING_CYCLES) {
      const c = clone(); c.billing_cycle = cy;
      expect(validateBillingEntryClaim(c).ok).toBe(true);
    }
    for (const s of ["choose-plan", "confirm-cycle"]) {
      const c = clone(); c.active_step = s;
      expect(validateBillingEntryClaim(c).ok).toBe(true);
    }
    const bad = clone(); bad.current_tier = "FREE";
    expect(validateBillingEntryClaim(bad).defects)
      .toContain("current-tier-not-allowed");
    const bad2 = clone(); bad2.billing_cycle = "Annual";
    expect(validateBillingEntryClaim(bad2).ok).toBe(false);
  });

  it("边界与列数", () => {
    const c = clone(); c.columns = 1;
    expect(billingEntryLayout(c)).toEqual([["choose-plan"], ["confirm-cycle"]]);
    const c4 = clone(); c4.columns = 4; c4.invoice_count = 9999;
    c4.steps[0].badge_count = 999;
    expect(validateBillingEntryClaim(c4).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateBillingEntryClaim(bad).defects)
      .toContain("columns-out-of-range");
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of [-1, 10000, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "3", true, null] as unknown[]) {
      const c = clone();
      (c as unknown as Record<string, unknown>).invoice_count = v;
      expect(validateBillingEntryClaim(c).ok).toBe(false);
    }
    const c = clone();
    (c.steps[0] as unknown as Record<string, unknown>).badge_count = "1";
    expect(validateBillingEntryClaim(c).ok).toBe(false);
  });

  it("非 boolean 与未知档周期步拒", () => {
    const c = clone();
    (c as unknown as Record<string, unknown>).enabled = 1;
    expect(validateBillingEntryClaim(c).defects)
      .toContain("enabled-not-boolean");
    const c2 = clone(); c2.active_step = "refund";
    expect(validateBillingEntryClaim(c2).ok).toBe(false);
    const c3 = clone();
    (c3.steps[0] as unknown as Record<string, unknown>).locked = "false";
    expect(validateBillingEntryClaim(c3).ok).toBe(false);
  });

  it("支付开通灰锁与当前步锁定拒", () => {
    const c = clone();
    c.steps[2].locked = false; c.steps[2].available = true;
    expect(validateBillingEntryClaim(c).defects)
      .toContain("payment-step-not-locked:2");
    const c2 = clone(); c2.active_step = "pay";
    expect(validateBillingEntryClaim(c2).defects)
      .toContain("active-step-locked");
    const c3 = clone();
    c3.steps[0].locked = true; // available 仍 true, 对版错
    expect(validateBillingEntryClaim(c3).ok).toBe(false);
  });

  it("会员支付内/不写死/等点头/收款未开通钉死", () => {
    for (const [k, v] of [
      ["membership_in_payment", false],
      ["configurable", false],
      ["requires_james_nod", false],
      ["payment_opened", true],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateBillingEntryClaim(c).ok).toBe(false);
    }
    const c = clone(); c.show_invoice = false; c.invoice_count = 2;
    expect(validateBillingEntryClaim(c).defects)
      .toContain("hidden-invoice-count-claimed");
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateBillingEntryClaim(c).ok).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角键拒, 条目级同严", () => {
    const missing = clone() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateBillingEntryClaim(missing).defects)
      .toContain("missing:columns");
    const extra = { ...clone(), extra_key: 1 };
    expect(validateBillingEntryClaim(extra).ok).toBe(false);
    // 西里尔 т 冒充 t
    const homo = { ...clone(), "currenт_tier": "free" };
    expect(validateBillingEntryClaim(homo).ok).toBe(false);
    const zw = { ...clone(), "columns​": 2 };
    expect(validateBillingEntryClaim(zw).ok).toBe(false);
    const fw = { ...clone(), "ｃolumns": 2 };
    expect(validateBillingEntryClaim(fw).ok).toBe(false);
    const entry = clone();
    (entry.steps[0] as unknown as Record<string, unknown>)["badge_counт"] = 0;
    expect(validateBillingEntryClaim(entry).ok).toBe(false);
  });

  it("步顺序标签条数钉死", () => {
    const c = clone();
    [c.steps[0], c.steps[1]] = [c.steps[1], c.steps[0]];
    expect(validateBillingEntryClaim(c).ok).toBe(false);
    const c2 = clone(); c2.steps[0].label_zh = "选套餐";
    expect(validateBillingEntryClaim(c2).defects)
      .toContain("entry-label-mismatch:0");
    const c3 = clone(); c3.steps = c3.steps.slice(0, 3);
    expect(validateBillingEntryClaim(c3).defects).toContain("steps-not-four");
    expect(BILLING_STEP_IDS).toHaveLength(4);
  });

  it("非对象 fail-closed 与 disabled 空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateBillingEntryClaim(v).ok).toBe(false);
      expect(billingEntryLayout(v)).toEqual([]);
      expect(billingEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateBillingEntryClaim(c).ok).toBe(true);
    expect(billingEntryLayout(c)).toEqual([]);
    expect(billingEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitBillingEntry({
      currentTier: "entry", billingCycle: "monthly",
      activeStep: "confirm-cycle", columns: 1,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.layout).toEqual([["choose-plan"], ["confirm-cycle"]]);
    }
    expect(planCockpitBillingEntry({ activeStep: "pay" }).ok).toBe(false);
    expect(planCockpitBillingEntry({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitBillingEntry(
      { bogus: 1 } as Record<string, unknown>).ok).toBe(false);
    const homo = planCockpitBillingEntry(
      { "currenтTier": "entry" } as Record<string, unknown>);
    expect(homo.ok).toBe(false);
    const quiet = planCockpitBillingEntry({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.summary_zh).toContain("静止");
  });
});

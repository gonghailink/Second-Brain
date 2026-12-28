import { describe, expect, it } from "vitest";
import {
  RENEW_CYCLE_IDS,
  RENEW_SECTION_IDS,
  RENEW_TIER_IDS,
  renewEntryLayout,
  renewEntrySummary,
  currentRenewEntryClaim,
  planCockpitRenewEntry,
  validateRenewEntryClaim,
} from "../../src/lib/cockpit-renew-entry-core";

const clone = () => structuredClone(currentRenewEntryClaim());

describe("cockpit renew entry core", () => {
  it("当前声明合法, 布局只排可用节, 摘要明标暂无与未开通", () => {
    const c = currentRenewEntryClaim();
    expect(validateRenewEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(renewEntryLayout(c)).toEqual([
      ["renew-overview", "renew-cycle"],
    ]);
    expect(renewEntrySummary(c)).toContain("暂无续费记录");
    expect(renewEntrySummary(c)).toContain("续费未开通");
    expect(renewEntrySummary(c)).toContain("手动续费到期降级不删");
    expect(c.price).toBeNull();
  });

  it("四档四周期四节逐一与大小写敏感", () => {
    for (const t of RENEW_TIER_IDS) {
      const c = clone(); c.current_tier = t;
      expect(validateRenewEntryClaim(c).ok).toBe(true);
    }
    for (const cy of RENEW_CYCLE_IDS) {
      const c = clone(); c.billing_cycle = cy;
      expect(validateRenewEntryClaim(c).ok).toBe(true);
    }
    for (const s of ["renew-overview", "renew-cycle"]) {
      const c = clone(); c.active_section = s;
      expect(validateRenewEntryClaim(c).ok).toBe(true);
    }
    const bad = clone(); bad.current_tier = "FREE";
    expect(validateRenewEntryClaim(bad).defects)
      .toContain("current-tier-not-allowed");
    const bad2 = clone(); bad2.billing_cycle = "Monthly";
    expect(validateRenewEntryClaim(bad2).defects)
      .toContain("billing-cycle-not-allowed");
    const bad3 = clone(); bad3.active_section = "Renew-Overview";
    expect(validateRenewEntryClaim(bad3).ok).toBe(false);
  });

  it("边界与列数", () => {
    const c = clone(); c.columns = 1;
    expect(renewEntryLayout(c)).toEqual([
      ["renew-overview"], ["renew-cycle"],
    ]);
    const c4 = clone(); c4.columns = 4;
    c4.current_tier = "high";
    c4.renew_count = 9999; c4.completed_count = 9999; c4.pending_count = 0;
    c4.sections[0].badge_count = 999;
    expect(validateRenewEntryClaim(c4).ok).toBe(true);
    expect(renewEntrySummary(c4)).toContain("续费9999笔");
    const exp = clone(); exp.current_tier = "entry";
    exp.days_until_expiry = 366;
    expect(validateRenewEntryClaim(exp).ok).toBe(true);
    const freeExp = clone(); freeExp.days_until_expiry = 30;
    expect(validateRenewEntryClaim(freeExp).defects)
      .toContain("free-tier-expiry-countdown");
    const badExp = clone(); badExp.current_tier = "entry";
    badExp.days_until_expiry = 367;
    expect(validateRenewEntryClaim(badExp).defects)
      .toContain("days-until-expiry-out-of-range");
    const bad = clone(); bad.columns = 5;
    expect(validateRenewEntryClaim(bad).defects)
      .toContain("columns-out-of-range");
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of [-1, 10000, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "3", true, null] as unknown[]) {
      const c = clone();
      (c as unknown as Record<string, unknown>).renew_count = v;
      expect(validateRenewEntryClaim(c).ok).toBe(false);
    }
    const c = clone();
    (c.sections[0] as unknown as Record<string, unknown>).badge_count = "1";
    expect(validateRenewEntryClaim(c).ok).toBe(false);
  });

  it("计数对版与藏空态与免费档待生效拒", () => {
    const c = clone(); c.current_tier = "entry";
    c.renew_count = 3; c.completed_count = 1; c.pending_count = 1;
    expect(validateRenewEntryClaim(c).defects)
      .toContain("renew-count-mismatch");
    const ok = clone(); ok.current_tier = "entry";
    ok.renew_count = 3; ok.completed_count = 1; ok.pending_count = 2;
    ok.show_empty = false;
    expect(validateRenewEntryClaim(ok).ok).toBe(true);
    const hidden = clone(); hidden.show_empty = false;
    expect(validateRenewEntryClaim(hidden).defects)
      .toContain("hidden-empty-renew-claimed");
    const free = clone();
    free.renew_count = 1; free.pending_count = 1;
    expect(validateRenewEntryClaim(free).defects)
      .toContain("free-tier-renew-pending");
  });

  it("非 boolean 与未知档周期节拒", () => {
    const c = clone();
    (c as unknown as Record<string, unknown>).enabled = 1;
    expect(validateRenewEntryClaim(c).defects)
      .toContain("enabled-not-boolean");
    const c2 = clone(); c2.active_section = "refund";
    expect(validateRenewEntryClaim(c2).ok).toBe(false);
    const c3 = clone();
    (c3.sections[0] as unknown as Record<string, unknown>).locked = "false";
    expect(validateRenewEntryClaim(c3).ok).toBe(false);
  });

  it("确认/回执灰锁与当前节锁定拒", () => {
    for (const i of [2, 3]) {
      const c = clone();
      c.sections[i].locked = false; c.sections[i].available = true;
      expect(validateRenewEntryClaim(c).defects)
        .toContain(`renew-section-not-locked:${i}`);
    }
    const c2 = clone(); c2.active_section = "renew-confirm";
    expect(validateRenewEntryClaim(c2).defects)
      .toContain("active-section-locked");
    const c3 = clone();
    c3.sections[0].locked = true; // available 仍 true, 对版错
    expect(validateRenewEntryClaim(c3).ok).toBe(false);
  });

  it("手动续费/会员支付内/不写死/等点头/未开通/降级保留不删钉死", () => {
    const badMode = clone(); badMode.renew_mode = "auto";
    expect(validateRenewEntryClaim(badMode).defects)
      .toContain("renew-mode-not-manual");
    for (const [k, v] of [
      ["membership_in_payment", false],
      ["configurable", false],
      ["requires_james_nod", false],
      ["downgrade_on_expiry", false],
      ["data_retained_on_expiry", false],
      ["payment_opened", true],
      ["renew_opened", true],
      ["delete_on_expiry", true],
      ["auto_charge", true],
      ["auto_renew", true],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateRenewEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateRenewEntryClaim(c).ok).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角键拒, 条目级同严", () => {
    const missing = clone() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateRenewEntryClaim(missing).defects)
      .toContain("missing:columns");
    const extra = { ...clone(), extra_key: 1 };
    expect(validateRenewEntryClaim(extra).ok).toBe(false);
    // 西里尔 т 冒充 t
    const homo = { ...clone(), "currenт_tier": "free" };
    expect(validateRenewEntryClaim(homo).ok).toBe(false);
    const zw = { ...clone(), "columns​": 2 };
    expect(validateRenewEntryClaim(zw).ok).toBe(false);
    const fw = { ...clone(), "ｃolumns": 2 };
    expect(validateRenewEntryClaim(fw).ok).toBe(false);
    const entry = clone();
    (entry.sections[0] as unknown as Record<string, unknown>)["badge_counт"] = 0;
    expect(validateRenewEntryClaim(entry).ok).toBe(false);
  });

  it("节顺序标签条数钉死", () => {
    const c = clone();
    [c.sections[0], c.sections[1]] = [c.sections[1], c.sections[0]];
    expect(validateRenewEntryClaim(c).ok).toBe(false);
    const c2 = clone(); c2.sections[0].label_zh = "续费";
    expect(validateRenewEntryClaim(c2).defects)
      .toContain("entry-label-mismatch:0");
    const c3 = clone(); c3.sections = c3.sections.slice(0, 3);
    expect(validateRenewEntryClaim(c3).defects)
      .toContain("sections-not-four");
    expect(RENEW_SECTION_IDS).toHaveLength(4);
  });

  it("非对象 fail-closed 与 disabled 空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateRenewEntryClaim(v).ok).toBe(false);
      expect(renewEntryLayout(v)).toEqual([]);
      expect(renewEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateRenewEntryClaim(c).ok).toBe(true);
    expect(renewEntryLayout(c)).toEqual([]);
    expect(renewEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitRenewEntry({
      currentTier: "entry", billingCycle: "annual",
      activeSection: "renew-cycle", columns: 1,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.layout).toEqual([
        ["renew-overview"], ["renew-cycle"],
      ]);
    }
    expect(planCockpitRenewEntry({ activeSection: "renew-confirm" }).ok)
      .toBe(false);
    expect(planCockpitRenewEntry({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitRenewEntry({ billingCycle: "weekly" }).ok).toBe(false);
    expect(planCockpitRenewEntry(
      { currentTier: "entry", daysUntilExpiry: 30 }).ok).toBe(true);
    expect(planCockpitRenewEntry({ daysUntilExpiry: 30 }).ok).toBe(false);
    expect(planCockpitRenewEntry(
      { bogus: 1 } as Record<string, unknown>).ok).toBe(false);
    const homo = planCockpitRenewEntry(
      { "currenтTier": "entry" } as Record<string, unknown>);
    expect(homo.ok).toBe(false);
    const quiet = planCockpitRenewEntry({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.summary_zh).toContain("静止");
  });
});

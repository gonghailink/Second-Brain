import { describe, expect, it } from "vitest";
import {
  DOWNGRADE_CYCLE_IDS,
  DOWNGRADE_SECTION_IDS,
  DOWNGRADE_TIER_IDS,
  downgradeEntryLayout,
  downgradeEntrySummary,
  currentDowngradeEntryClaim,
  planCockpitDowngradeEntry,
  validateDowngradeEntryClaim,
} from "../../src/lib/cockpit-downgrade-entry-core";

const clone = () => structuredClone(currentDowngradeEntryClaim());

describe("cockpit downgrade entry core", () => {
  it("当前声明合法, 布局只排可用节, 摘要明标暂无与未开通", () => {
    const c = currentDowngradeEntryClaim();
    expect(validateDowngradeEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(downgradeEntryLayout(c)).toEqual([
      ["downgrade-overview", "downgrade-target"],
    ]);
    expect(downgradeEntrySummary(c)).toContain("暂无降级记录");
    expect(downgradeEntrySummary(c)).toContain("降级未开通");
    expect(downgradeEntrySummary(c)).toContain("手动申请");
    expect(c.price).toBeNull();
  });

  it("四档四周期四节逐一与大小写敏感", () => {
    for (const t of DOWNGRADE_TIER_IDS) {
      const c = clone(); c.current_tier = t; c.target_tier = t;
      expect(validateDowngradeEntryClaim(c).ok).toBe(true);
    }
    for (const cy of DOWNGRADE_CYCLE_IDS) {
      const c = clone(); c.billing_cycle = cy;
      expect(validateDowngradeEntryClaim(c).ok).toBe(true);
    }
    for (const s of ["downgrade-overview", "downgrade-target"]) {
      const c = clone(); c.active_section = s;
      expect(validateDowngradeEntryClaim(c).ok).toBe(true);
    }
    const bad = clone(); bad.current_tier = "FREE";
    expect(validateDowngradeEntryClaim(bad).defects)
      .toContain("current-tier-not-allowed");
    const bad2 = clone(); bad2.billing_cycle = "Monthly";
    expect(validateDowngradeEntryClaim(bad2).defects)
      .toContain("billing-cycle-not-allowed");
    const bad3 = clone(); bad3.active_section = "Downgrade-Overview";
    expect(validateDowngradeEntryClaim(bad3).ok).toBe(false);
  });

  it("边界与列数", () => {
    const c = clone(); c.columns = 1;
    expect(downgradeEntryLayout(c)).toEqual([
      ["downgrade-overview"], ["downgrade-target"],
    ]);
    const c4 = clone(); c4.columns = 4;
    c4.current_tier = "high"; c4.target_tier = "high";
    c4.downgrade_count = 9999; c4.completed_count = 9999; c4.pending_count = 0;
    c4.sections[0].badge_count = 999;
    expect(validateDowngradeEntryClaim(c4).ok).toBe(true);
    expect(downgradeEntrySummary(c4)).toContain("降级9999笔");
    const exp = clone(); exp.current_tier = "entry";
    exp.days_until_expiry = 366;
    expect(validateDowngradeEntryClaim(exp).ok).toBe(true);
    const freeExp = clone(); freeExp.current_tier = "free"; freeExp.target_tier = "free"; freeExp.days_until_expiry = 30;
    expect(validateDowngradeEntryClaim(freeExp).defects)
      .toContain("free-tier-expiry-countdown");
    const badExp = clone(); badExp.current_tier = "entry";
    badExp.days_until_expiry = 367;
    expect(validateDowngradeEntryClaim(badExp).defects)
      .toContain("days-until-expiry-out-of-range");
    const bad = clone(); bad.columns = 5;
    expect(validateDowngradeEntryClaim(bad).defects)
      .toContain("columns-out-of-range");
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of [-1, 10000, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "3", true, null] as unknown[]) {
      const c = clone();
      (c as unknown as Record<string, unknown>).downgrade_count = v;
      expect(validateDowngradeEntryClaim(c).ok).toBe(false);
    }
    const c = clone();
    (c.sections[0] as unknown as Record<string, unknown>).badge_count = "1";
    expect(validateDowngradeEntryClaim(c).ok).toBe(false);
  });

  it("计数对版与藏空态与同档/升级冒充降级拒", () => {
    const c = clone(); c.current_tier = "entry";
    c.downgrade_count = 3; c.completed_count = 1; c.pending_count = 1;
    expect(validateDowngradeEntryClaim(c).defects)
      .toContain("downgrade-count-mismatch");
    const ok = clone(); ok.current_tier = "mid"; ok.target_tier = "entry";
    ok.downgrade_count = 3; ok.completed_count = 1; ok.pending_count = 2;
    ok.show_empty = false;
    expect(validateDowngradeEntryClaim(ok).ok).toBe(true);
    const hidden = clone(); hidden.show_empty = false;
    expect(validateDowngradeEntryClaim(hidden).defects)
      .toContain("hidden-empty-downgrade-claimed");
    const same = clone(); same.target_tier = "entry";
    same.downgrade_count = 1; same.pending_count = 1;
    expect(validateDowngradeEntryClaim(same).defects)
      .toContain("same-tier-downgrade-pending");
    const higher = clone(); higher.current_tier = "entry";
    higher.target_tier = "mid";
    expect(validateDowngradeEntryClaim(higher).defects)
      .toContain("target-tier-not-lower");
    const badTarget = clone(); badTarget.target_tier = "vip";
    expect(validateDowngradeEntryClaim(badTarget).defects)
      .toContain("target-tier-not-allowed");
  });

  it("非 boolean 与未知档周期节拒", () => {
    const c = clone();
    (c as unknown as Record<string, unknown>).enabled = 1;
    expect(validateDowngradeEntryClaim(c).defects)
      .toContain("enabled-not-boolean");
    const c2 = clone(); c2.active_section = "refund";
    expect(validateDowngradeEntryClaim(c2).ok).toBe(false);
    const c3 = clone();
    (c3.sections[0] as unknown as Record<string, unknown>).locked = "false";
    expect(validateDowngradeEntryClaim(c3).ok).toBe(false);
  });

  it("确认/回执灰锁与当前节锁定拒", () => {
    for (const i of [2, 3]) {
      const c = clone();
      c.sections[i].locked = false; c.sections[i].available = true;
      expect(validateDowngradeEntryClaim(c).defects)
        .toContain(`downgrade-section-not-locked:${i}`);
    }
    const c2 = clone(); c2.active_section = "downgrade-confirm";
    expect(validateDowngradeEntryClaim(c2).defects)
      .toContain("active-section-locked");
    const c3 = clone();
    c3.sections[0].locked = true; // available 仍 true, 对版错
    expect(validateDowngradeEntryClaim(c3).ok).toBe(false);
  });

  it("手动申请期末生效/会员支付内/不写死/等点头/未开通/降级保留不删钉死", () => {
    const badMode = clone(); badMode.downgrade_mode = "auto";
    expect(validateDowngradeEntryClaim(badMode).defects)
      .toContain("downgrade-mode-not-manual");
    const badEff = clone(); badEff.effective_mode = "immediate";
    expect(validateDowngradeEntryClaim(badEff).defects)
      .toContain("effective-mode-not-period-end");
    for (const [k, v] of [
      ["membership_in_payment", false],
      ["configurable", false],
      ["requires_james_nod", false],
      ["downgrade_on_expiry", false],
      ["data_retained_on_expiry", false],
      ["payment_opened", true],
      ["downgrade_opened", true],
      ["delete_on_expiry", true],
      ["auto_charge", true],
      ["immediate_downgrade", true],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateDowngradeEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateDowngradeEntryClaim(c).ok).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角键拒, 条目级同严", () => {
    const missing = clone() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateDowngradeEntryClaim(missing).defects)
      .toContain("missing:columns");
    const extra = { ...clone(), extra_key: 1 };
    expect(validateDowngradeEntryClaim(extra).ok).toBe(false);
    // 西里尔 т 冒充 t
    const homo = { ...clone(), "currenт_tier": "free" };
    expect(validateDowngradeEntryClaim(homo).ok).toBe(false);
    const zw = { ...clone(), "columns​": 2 };
    expect(validateDowngradeEntryClaim(zw).ok).toBe(false);
    const fw = { ...clone(), "ｃolumns": 2 };
    expect(validateDowngradeEntryClaim(fw).ok).toBe(false);
    const entry = clone();
    (entry.sections[0] as unknown as Record<string, unknown>)["badge_counт"] = 0;
    expect(validateDowngradeEntryClaim(entry).ok).toBe(false);
  });

  it("节顺序标签条数钉死", () => {
    const c = clone();
    [c.sections[0], c.sections[1]] = [c.sections[1], c.sections[0]];
    expect(validateDowngradeEntryClaim(c).ok).toBe(false);
    const c2 = clone(); c2.sections[0].label_zh = "降级";
    expect(validateDowngradeEntryClaim(c2).defects)
      .toContain("entry-label-mismatch:0");
    const c3 = clone(); c3.sections = c3.sections.slice(0, 3);
    expect(validateDowngradeEntryClaim(c3).defects)
      .toContain("sections-not-four");
    expect(DOWNGRADE_SECTION_IDS).toHaveLength(4);
  });

  it("非对象 fail-closed 与 disabled 空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateDowngradeEntryClaim(v).ok).toBe(false);
      expect(downgradeEntryLayout(v)).toEqual([]);
      expect(downgradeEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateDowngradeEntryClaim(c).ok).toBe(true);
    expect(downgradeEntryLayout(c)).toEqual([]);
    expect(downgradeEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitDowngradeEntry({
      currentTier: "entry", billingCycle: "annual",
      activeSection: "downgrade-target", columns: 1,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.layout).toEqual([
        ["downgrade-overview"], ["downgrade-target"],
      ]);
    }
    expect(planCockpitDowngradeEntry({ activeSection: "downgrade-confirm" }).ok)
      .toBe(false);
    expect(planCockpitDowngradeEntry({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitDowngradeEntry(
      { currentTier: "mid", targetTier: "entry" }).ok).toBe(true);
    expect(planCockpitDowngradeEntry(
      { currentTier: "free", targetTier: "high" }).ok).toBe(false);
    expect(planCockpitDowngradeEntry({ billingCycle: "weekly" }).ok).toBe(false);
    expect(planCockpitDowngradeEntry(
      { currentTier: "entry", daysUntilExpiry: 30 }).ok).toBe(true);
    expect(planCockpitDowngradeEntry(
      { currentTier: "free", targetTier: "free", daysUntilExpiry: 30 }).ok).toBe(false);
    expect(planCockpitDowngradeEntry(
      { bogus: 1 } as Record<string, unknown>).ok).toBe(false);
    const homo = planCockpitDowngradeEntry(
      { "currenтTier": "entry" } as Record<string, unknown>);
    expect(homo.ok).toBe(false);
    const quiet = planCockpitDowngradeEntry({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.summary_zh).toContain("静止");
  });
});

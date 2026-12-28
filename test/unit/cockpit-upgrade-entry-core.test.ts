import { describe, expect, it } from "vitest";
import {
  UPGRADE_CYCLE_IDS,
  UPGRADE_SECTION_IDS,
  UPGRADE_TIER_IDS,
  upgradeEntryLayout,
  upgradeEntrySummary,
  currentUpgradeEntryClaim,
  planCockpitUpgradeEntry,
  validateUpgradeEntryClaim,
} from "../../src/lib/cockpit-upgrade-entry-core";

const clone = () => structuredClone(currentUpgradeEntryClaim());

describe("cockpit upgrade entry core", () => {
  it("当前声明合法, 布局只排可用节, 摘要明标暂无与未开通", () => {
    const c = currentUpgradeEntryClaim();
    expect(validateUpgradeEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(upgradeEntryLayout(c)).toEqual([
      ["upgrade-overview", "upgrade-target"],
    ]);
    expect(upgradeEntrySummary(c)).toContain("暂无升级记录");
    expect(upgradeEntrySummary(c)).toContain("升级未开通");
    expect(upgradeEntrySummary(c)).toContain("手动升级");
    expect(c.price).toBeNull();
  });

  it("四档四周期四节逐一与大小写敏感", () => {
    for (const t of UPGRADE_TIER_IDS) {
      const c = clone(); c.current_tier = t; c.target_tier = t;
      expect(validateUpgradeEntryClaim(c).ok).toBe(true);
    }
    for (const cy of UPGRADE_CYCLE_IDS) {
      const c = clone(); c.billing_cycle = cy;
      expect(validateUpgradeEntryClaim(c).ok).toBe(true);
    }
    for (const s of ["upgrade-overview", "upgrade-target"]) {
      const c = clone(); c.active_section = s;
      expect(validateUpgradeEntryClaim(c).ok).toBe(true);
    }
    const bad = clone(); bad.current_tier = "FREE";
    expect(validateUpgradeEntryClaim(bad).defects)
      .toContain("current-tier-not-allowed");
    const bad2 = clone(); bad2.billing_cycle = "Monthly";
    expect(validateUpgradeEntryClaim(bad2).defects)
      .toContain("billing-cycle-not-allowed");
    const bad3 = clone(); bad3.active_section = "Upgrade-Overview";
    expect(validateUpgradeEntryClaim(bad3).ok).toBe(false);
  });

  it("边界与列数", () => {
    const c = clone(); c.columns = 1;
    expect(upgradeEntryLayout(c)).toEqual([
      ["upgrade-overview"], ["upgrade-target"],
    ]);
    const c4 = clone(); c4.columns = 4;
    c4.current_tier = "high"; c4.target_tier = "high";
    c4.upgrade_count = 9999; c4.completed_count = 9999; c4.pending_count = 0;
    c4.sections[0].badge_count = 999;
    expect(validateUpgradeEntryClaim(c4).ok).toBe(true);
    expect(upgradeEntrySummary(c4)).toContain("升级9999笔");
    const exp = clone(); exp.current_tier = "entry";
    exp.days_until_expiry = 366;
    expect(validateUpgradeEntryClaim(exp).ok).toBe(true);
    const freeExp = clone(); freeExp.days_until_expiry = 30;
    expect(validateUpgradeEntryClaim(freeExp).defects)
      .toContain("free-tier-expiry-countdown");
    const badExp = clone(); badExp.current_tier = "entry";
    badExp.days_until_expiry = 367;
    expect(validateUpgradeEntryClaim(badExp).defects)
      .toContain("days-until-expiry-out-of-range");
    const bad = clone(); bad.columns = 5;
    expect(validateUpgradeEntryClaim(bad).defects)
      .toContain("columns-out-of-range");
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of [-1, 10000, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "3", true, null] as unknown[]) {
      const c = clone();
      (c as unknown as Record<string, unknown>).upgrade_count = v;
      expect(validateUpgradeEntryClaim(c).ok).toBe(false);
    }
    const c = clone();
    (c.sections[0] as unknown as Record<string, unknown>).badge_count = "1";
    expect(validateUpgradeEntryClaim(c).ok).toBe(false);
  });

  it("计数对版与藏空态与同档/降级冒充升级拒", () => {
    const c = clone(); c.current_tier = "entry";
    c.upgrade_count = 3; c.completed_count = 1; c.pending_count = 1;
    expect(validateUpgradeEntryClaim(c).defects)
      .toContain("upgrade-count-mismatch");
    const ok = clone(); ok.current_tier = "entry"; ok.target_tier = "mid";
    ok.upgrade_count = 3; ok.completed_count = 1; ok.pending_count = 2;
    ok.show_empty = false;
    expect(validateUpgradeEntryClaim(ok).ok).toBe(true);
    const hidden = clone(); hidden.show_empty = false;
    expect(validateUpgradeEntryClaim(hidden).defects)
      .toContain("hidden-empty-upgrade-claimed");
    const same = clone(); same.target_tier = "free";
    same.upgrade_count = 1; same.pending_count = 1;
    expect(validateUpgradeEntryClaim(same).defects)
      .toContain("same-tier-upgrade-pending");
    const lower = clone(); lower.current_tier = "mid";
    lower.target_tier = "entry";
    expect(validateUpgradeEntryClaim(lower).defects)
      .toContain("target-tier-not-higher");
    const badTarget = clone(); badTarget.target_tier = "vip";
    expect(validateUpgradeEntryClaim(badTarget).defects)
      .toContain("target-tier-not-allowed");
  });

  it("非 boolean 与未知档周期节拒", () => {
    const c = clone();
    (c as unknown as Record<string, unknown>).enabled = 1;
    expect(validateUpgradeEntryClaim(c).defects)
      .toContain("enabled-not-boolean");
    const c2 = clone(); c2.active_section = "refund";
    expect(validateUpgradeEntryClaim(c2).ok).toBe(false);
    const c3 = clone();
    (c3.sections[0] as unknown as Record<string, unknown>).locked = "false";
    expect(validateUpgradeEntryClaim(c3).ok).toBe(false);
  });

  it("确认/回执灰锁与当前节锁定拒", () => {
    for (const i of [2, 3]) {
      const c = clone();
      c.sections[i].locked = false; c.sections[i].available = true;
      expect(validateUpgradeEntryClaim(c).defects)
        .toContain(`upgrade-section-not-locked:${i}`);
    }
    const c2 = clone(); c2.active_section = "upgrade-confirm";
    expect(validateUpgradeEntryClaim(c2).defects)
      .toContain("active-section-locked");
    const c3 = clone();
    c3.sections[0].locked = true; // available 仍 true, 对版错
    expect(validateUpgradeEntryClaim(c3).ok).toBe(false);
  });

  it("手动升级/会员支付内/不写死/等点头/未开通/降级保留不删钉死", () => {
    const badMode = clone(); badMode.upgrade_mode = "auto";
    expect(validateUpgradeEntryClaim(badMode).defects)
      .toContain("upgrade-mode-not-manual");
    for (const [k, v] of [
      ["membership_in_payment", false],
      ["configurable", false],
      ["requires_james_nod", false],
      ["downgrade_on_expiry", false],
      ["data_retained_on_expiry", false],
      ["payment_opened", true],
      ["upgrade_opened", true],
      ["delete_on_expiry", true],
      ["auto_charge", true],
      ["auto_upgrade", true],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateUpgradeEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateUpgradeEntryClaim(c).ok).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角键拒, 条目级同严", () => {
    const missing = clone() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateUpgradeEntryClaim(missing).defects)
      .toContain("missing:columns");
    const extra = { ...clone(), extra_key: 1 };
    expect(validateUpgradeEntryClaim(extra).ok).toBe(false);
    // 西里尔 т 冒充 t
    const homo = { ...clone(), "currenт_tier": "free" };
    expect(validateUpgradeEntryClaim(homo).ok).toBe(false);
    const zw = { ...clone(), "columns​": 2 };
    expect(validateUpgradeEntryClaim(zw).ok).toBe(false);
    const fw = { ...clone(), "ｃolumns": 2 };
    expect(validateUpgradeEntryClaim(fw).ok).toBe(false);
    const entry = clone();
    (entry.sections[0] as unknown as Record<string, unknown>)["badge_counт"] = 0;
    expect(validateUpgradeEntryClaim(entry).ok).toBe(false);
  });

  it("节顺序标签条数钉死", () => {
    const c = clone();
    [c.sections[0], c.sections[1]] = [c.sections[1], c.sections[0]];
    expect(validateUpgradeEntryClaim(c).ok).toBe(false);
    const c2 = clone(); c2.sections[0].label_zh = "升级";
    expect(validateUpgradeEntryClaim(c2).defects)
      .toContain("entry-label-mismatch:0");
    const c3 = clone(); c3.sections = c3.sections.slice(0, 3);
    expect(validateUpgradeEntryClaim(c3).defects)
      .toContain("sections-not-four");
    expect(UPGRADE_SECTION_IDS).toHaveLength(4);
  });

  it("非对象 fail-closed 与 disabled 空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateUpgradeEntryClaim(v).ok).toBe(false);
      expect(upgradeEntryLayout(v)).toEqual([]);
      expect(upgradeEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateUpgradeEntryClaim(c).ok).toBe(true);
    expect(upgradeEntryLayout(c)).toEqual([]);
    expect(upgradeEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitUpgradeEntry({
      currentTier: "entry", billingCycle: "annual",
      activeSection: "upgrade-target", columns: 1,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.layout).toEqual([
        ["upgrade-overview"], ["upgrade-target"],
      ]);
    }
    expect(planCockpitUpgradeEntry({ activeSection: "upgrade-confirm" }).ok)
      .toBe(false);
    expect(planCockpitUpgradeEntry({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitUpgradeEntry(
      { currentTier: "mid", targetTier: "entry" }).ok).toBe(false);
    expect(planCockpitUpgradeEntry(
      { currentTier: "free", targetTier: "high" }).ok).toBe(true);
    expect(planCockpitUpgradeEntry({ billingCycle: "weekly" }).ok).toBe(false);
    expect(planCockpitUpgradeEntry(
      { currentTier: "entry", daysUntilExpiry: 30 }).ok).toBe(true);
    expect(planCockpitUpgradeEntry({ daysUntilExpiry: 30 }).ok).toBe(false);
    expect(planCockpitUpgradeEntry(
      { bogus: 1 } as Record<string, unknown>).ok).toBe(false);
    const homo = planCockpitUpgradeEntry(
      { "currenтTier": "entry" } as Record<string, unknown>);
    expect(homo.ok).toBe(false);
    const quiet = planCockpitUpgradeEntry({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.summary_zh).toContain("静止");
  });
});

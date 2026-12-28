import { describe, expect, it } from "vitest";
import {
  CANCEL_CYCLE_IDS,
  CANCEL_SECTION_IDS,
  CANCEL_TIER_IDS,
  cancelEntryLayout,
  cancelEntrySummary,
  currentCancelEntryClaim,
  planCockpitCancelEntry,
  validateCancelEntryClaim,
} from "../../src/lib/cockpit-cancel-entry-core";

const clone = () => structuredClone(currentCancelEntryClaim());

describe("cockpit cancel entry core", () => {
  it("当前声明合法, 布局只排可用节, 摘要明标暂无与未开通", () => {
    const c = currentCancelEntryClaim();
    expect(validateCancelEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(cancelEntryLayout(c)).toEqual([
      ["cancel-overview", "cancel-effects"],
    ]);
    expect(cancelEntrySummary(c)).toContain("暂无取消记录");
    expect(cancelEntrySummary(c)).toContain("取消未开通");
    expect(cancelEntrySummary(c)).toContain("期末生效降级不删");
    expect(c.price).toBeNull();
  });

  it("四档四周期四节逐一与大小写敏感", () => {
    for (const t of CANCEL_TIER_IDS) {
      const c = clone(); c.current_tier = t;
      expect(validateCancelEntryClaim(c).ok).toBe(true);
    }
    for (const cy of CANCEL_CYCLE_IDS) {
      const c = clone(); c.billing_cycle = cy;
      expect(validateCancelEntryClaim(c).ok).toBe(true);
    }
    for (const s of ["cancel-overview", "cancel-effects"]) {
      const c = clone(); c.active_section = s;
      expect(validateCancelEntryClaim(c).ok).toBe(true);
    }
    const bad = clone(); bad.current_tier = "FREE";
    expect(validateCancelEntryClaim(bad).defects)
      .toContain("current-tier-not-allowed");
    const bad2 = clone(); bad2.billing_cycle = "Monthly";
    expect(validateCancelEntryClaim(bad2).defects)
      .toContain("billing-cycle-not-allowed");
    const bad3 = clone(); bad3.active_section = "Cancel-Overview";
    expect(validateCancelEntryClaim(bad3).ok).toBe(false);
  });

  it("边界与列数", () => {
    const c = clone(); c.columns = 1;
    expect(cancelEntryLayout(c)).toEqual([
      ["cancel-overview"], ["cancel-effects"],
    ]);
    const c4 = clone(); c4.columns = 4;
    c4.current_tier = "high";
    c4.cancel_count = 9999; c4.completed_count = 9999; c4.pending_count = 0;
    c4.sections[0].badge_count = 999;
    expect(validateCancelEntryClaim(c4).ok).toBe(true);
    expect(cancelEntrySummary(c4)).toContain("取消9999笔");
    const bad = clone(); bad.columns = 5;
    expect(validateCancelEntryClaim(bad).defects)
      .toContain("columns-out-of-range");
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of [-1, 10000, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "3", true, null] as unknown[]) {
      const c = clone();
      (c as unknown as Record<string, unknown>).cancel_count = v;
      expect(validateCancelEntryClaim(c).ok).toBe(false);
    }
    const c = clone();
    (c.sections[0] as unknown as Record<string, unknown>).badge_count = "1";
    expect(validateCancelEntryClaim(c).ok).toBe(false);
  });

  it("计数对版与藏空态与免费档待生效拒", () => {
    const c = clone(); c.current_tier = "entry";
    c.cancel_count = 3; c.completed_count = 1; c.pending_count = 1;
    expect(validateCancelEntryClaim(c).defects)
      .toContain("cancel-count-mismatch");
    const ok = clone(); ok.current_tier = "entry";
    ok.cancel_count = 3; ok.completed_count = 1; ok.pending_count = 2;
    ok.show_empty = false;
    expect(validateCancelEntryClaim(ok).ok).toBe(true);
    const hidden = clone(); hidden.show_empty = false;
    expect(validateCancelEntryClaim(hidden).defects)
      .toContain("hidden-empty-cancel-claimed");
    const free = clone();
    free.cancel_count = 1; free.pending_count = 1;
    expect(validateCancelEntryClaim(free).defects)
      .toContain("free-tier-cancel-pending");
  });

  it("非 boolean 与未知档周期节拒", () => {
    const c = clone();
    (c as unknown as Record<string, unknown>).enabled = 1;
    expect(validateCancelEntryClaim(c).defects)
      .toContain("enabled-not-boolean");
    const c2 = clone(); c2.active_section = "refund";
    expect(validateCancelEntryClaim(c2).ok).toBe(false);
    const c3 = clone();
    (c3.sections[0] as unknown as Record<string, unknown>).locked = "false";
    expect(validateCancelEntryClaim(c3).ok).toBe(false);
  });

  it("确认/回执灰锁与当前节锁定拒", () => {
    for (const i of [2, 3]) {
      const c = clone();
      c.sections[i].locked = false; c.sections[i].available = true;
      expect(validateCancelEntryClaim(c).defects)
        .toContain(`cancel-section-not-locked:${i}`);
    }
    const c2 = clone(); c2.active_section = "cancel-confirm";
    expect(validateCancelEntryClaim(c2).defects)
      .toContain("active-section-locked");
    const c3 = clone();
    c3.sections[0].locked = true; // available 仍 true, 对版错
    expect(validateCancelEntryClaim(c3).ok).toBe(false);
  });

  it("期末生效/会员支付内/不写死/等点头/未开通/降级保留不删钉死", () => {
    const badMode = clone(); badMode.effective_mode = "immediate";
    expect(validateCancelEntryClaim(badMode).defects)
      .toContain("effective-mode-not-period-end");
    for (const [k, v] of [
      ["membership_in_payment", false],
      ["configurable", false],
      ["requires_james_nod", false],
      ["downgrade_on_cancel", false],
      ["data_retained_on_cancel", false],
      ["payment_opened", true],
      ["cancel_opened", true],
      ["delete_on_cancel", true],
      ["immediate_cancel", true],
      ["auto_renew", true],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateCancelEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateCancelEntryClaim(c).ok).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角键拒, 条目级同严", () => {
    const missing = clone() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateCancelEntryClaim(missing).defects)
      .toContain("missing:columns");
    const extra = { ...clone(), extra_key: 1 };
    expect(validateCancelEntryClaim(extra).ok).toBe(false);
    // 西里尔 т 冒充 t
    const homo = { ...clone(), "currenт_tier": "free" };
    expect(validateCancelEntryClaim(homo).ok).toBe(false);
    const zw = { ...clone(), "columns​": 2 };
    expect(validateCancelEntryClaim(zw).ok).toBe(false);
    const fw = { ...clone(), "ｃolumns": 2 };
    expect(validateCancelEntryClaim(fw).ok).toBe(false);
    const entry = clone();
    (entry.sections[0] as unknown as Record<string, unknown>)["badge_counт"] = 0;
    expect(validateCancelEntryClaim(entry).ok).toBe(false);
  });

  it("节顺序标签条数钉死", () => {
    const c = clone();
    [c.sections[0], c.sections[1]] = [c.sections[1], c.sections[0]];
    expect(validateCancelEntryClaim(c).ok).toBe(false);
    const c2 = clone(); c2.sections[0].label_zh = "取消";
    expect(validateCancelEntryClaim(c2).defects)
      .toContain("entry-label-mismatch:0");
    const c3 = clone(); c3.sections = c3.sections.slice(0, 3);
    expect(validateCancelEntryClaim(c3).defects)
      .toContain("sections-not-four");
    expect(CANCEL_SECTION_IDS).toHaveLength(4);
  });

  it("非对象 fail-closed 与 disabled 空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateCancelEntryClaim(v).ok).toBe(false);
      expect(cancelEntryLayout(v)).toEqual([]);
      expect(cancelEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateCancelEntryClaim(c).ok).toBe(true);
    expect(cancelEntryLayout(c)).toEqual([]);
    expect(cancelEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitCancelEntry({
      currentTier: "entry", billingCycle: "annual",
      activeSection: "cancel-effects", columns: 1,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.layout).toEqual([
        ["cancel-overview"], ["cancel-effects"],
      ]);
    }
    expect(planCockpitCancelEntry({ activeSection: "cancel-confirm" }).ok)
      .toBe(false);
    expect(planCockpitCancelEntry({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitCancelEntry({ billingCycle: "weekly" }).ok).toBe(false);
    expect(planCockpitCancelEntry(
      { bogus: 1 } as Record<string, unknown>).ok).toBe(false);
    const homo = planCockpitCancelEntry(
      { "currenтTier": "entry" } as Record<string, unknown>);
    expect(homo.ok).toBe(false);
    const quiet = planCockpitCancelEntry({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.summary_zh).toContain("静止");
  });
});

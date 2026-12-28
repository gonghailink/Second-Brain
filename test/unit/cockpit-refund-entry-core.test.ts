import { describe, expect, it } from "vitest";
import {
  REFUND_SECTION_IDS,
  REFUND_TIER_IDS,
  currentRefundEntryClaim,
  planCockpitRefundEntry,
  refundEntryLayout,
  refundEntrySummary,
  validateRefundEntryClaim,
} from "../../src/lib/cockpit-refund-entry-core";

const clone = () => structuredClone(currentRefundEntryClaim());

describe("cockpit refund entry core", () => {
  it("当前声明合法, 布局只排可用节, 摘要明标暂无与未开通", () => {
    const c = currentRefundEntryClaim();
    expect(validateRefundEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(refundEntryLayout(c)).toEqual([
      ["refund-list", "refund-detail"], ["refund-policy"],
    ]);
    expect(refundEntrySummary(c)).toContain("暂无退款");
    expect(refundEntrySummary(c)).toContain("退款未开通");
    expect(c.price).toBeNull();
  });

  it("四档四节逐一与大小写敏感", () => {
    for (const t of REFUND_TIER_IDS) {
      const c = clone(); c.current_tier = t;
      expect(validateRefundEntryClaim(c).ok).toBe(true);
    }
    for (const s of ["refund-list", "refund-detail", "refund-policy"]) {
      const c = clone(); c.active_section = s;
      expect(validateRefundEntryClaim(c).ok).toBe(true);
    }
    const bad = clone(); bad.current_tier = "FREE";
    expect(validateRefundEntryClaim(bad).defects)
      .toContain("current-tier-not-allowed");
    const bad2 = clone(); bad2.active_section = "Refund-List";
    expect(validateRefundEntryClaim(bad2).ok).toBe(false);
  });

  it("边界与列数", () => {
    const c = clone(); c.columns = 1;
    expect(refundEntryLayout(c)).toEqual([
      ["refund-list"], ["refund-detail"], ["refund-policy"],
    ]);
    const c4 = clone(); c4.columns = 4;
    c4.refund_count = 9999; c4.completed_count = 9999; c4.pending_count = 0;
    c4.sections[0].badge_count = 999;
    expect(validateRefundEntryClaim(c4).ok).toBe(true);
    expect(refundEntrySummary(c4)).toContain("退款9999笔");
    const bad = clone(); bad.columns = 5;
    expect(validateRefundEntryClaim(bad).defects)
      .toContain("columns-out-of-range");
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of [-1, 10000, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "3", true, null] as unknown[]) {
      const c = clone();
      (c as unknown as Record<string, unknown>).refund_count = v;
      expect(validateRefundEntryClaim(c).ok).toBe(false);
    }
    const c = clone();
    (c.sections[0] as unknown as Record<string, unknown>).badge_count = "1";
    expect(validateRefundEntryClaim(c).ok).toBe(false);
  });

  it("计数对版与藏空态拒", () => {
    const c = clone();
    c.refund_count = 3; c.completed_count = 1; c.pending_count = 1;
    expect(validateRefundEntryClaim(c).defects)
      .toContain("refund-count-mismatch");
    const ok = clone();
    ok.refund_count = 3; ok.completed_count = 1; ok.pending_count = 2;
    ok.show_empty = false;
    expect(validateRefundEntryClaim(ok).ok).toBe(true);
    const hidden = clone(); hidden.show_empty = false;
    expect(validateRefundEntryClaim(hidden).defects)
      .toContain("hidden-empty-refund-claimed");
  });

  it("非 boolean 与未知档节拒", () => {
    const c = clone();
    (c as unknown as Record<string, unknown>).enabled = 1;
    expect(validateRefundEntryClaim(c).defects)
      .toContain("enabled-not-boolean");
    const c2 = clone(); c2.active_section = "invoice";
    expect(validateRefundEntryClaim(c2).ok).toBe(false);
    const c3 = clone();
    (c3.sections[0] as unknown as Record<string, unknown>).locked = "false";
    expect(validateRefundEntryClaim(c3).ok).toBe(false);
  });

  it("申请退款灰锁与当前节锁定拒", () => {
    const c = clone();
    c.sections[3].locked = false; c.sections[3].available = true;
    expect(validateRefundEntryClaim(c).defects)
      .toContain("refund-apply-section-not-locked:3");
    const c2 = clone(); c2.active_section = "refund-apply";
    expect(validateRefundEntryClaim(c2).defects)
      .toContain("active-section-locked");
    const c3 = clone();
    c3.sections[0].locked = true; // available 仍 true, 对版错
    expect(validateRefundEntryClaim(c3).ok).toBe(false);
  });

  it("会员支付内/不写死/等点头/收款退款未开通/降级不删钉死", () => {
    for (const [k, v] of [
      ["membership_in_payment", false],
      ["configurable", false],
      ["requires_james_nod", false],
      ["downgrade_on_refund", false],
      ["payment_opened", true],
      ["refund_opened", true],
      ["auto_refund", true],
      ["delete_on_refund", true],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateRefundEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateRefundEntryClaim(c).ok).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角键拒, 条目级同严", () => {
    const missing = clone() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateRefundEntryClaim(missing).defects)
      .toContain("missing:columns");
    const extra = { ...clone(), extra_key: 1 };
    expect(validateRefundEntryClaim(extra).ok).toBe(false);
    // 西里尔 т 冒充 t
    const homo = { ...clone(), "currenт_tier": "free" };
    expect(validateRefundEntryClaim(homo).ok).toBe(false);
    const zw = { ...clone(), "columns​": 2 };
    expect(validateRefundEntryClaim(zw).ok).toBe(false);
    const fw = { ...clone(), "ｃolumns": 2 };
    expect(validateRefundEntryClaim(fw).ok).toBe(false);
    const entry = clone();
    (entry.sections[0] as unknown as Record<string, unknown>)["badge_counт"] = 0;
    expect(validateRefundEntryClaim(entry).ok).toBe(false);
  });

  it("节顺序标签条数钉死", () => {
    const c = clone();
    [c.sections[0], c.sections[1]] = [c.sections[1], c.sections[0]];
    expect(validateRefundEntryClaim(c).ok).toBe(false);
    const c2 = clone(); c2.sections[0].label_zh = "退款";
    expect(validateRefundEntryClaim(c2).defects)
      .toContain("entry-label-mismatch:0");
    const c3 = clone(); c3.sections = c3.sections.slice(0, 3);
    expect(validateRefundEntryClaim(c3).defects)
      .toContain("sections-not-four");
    expect(REFUND_SECTION_IDS).toHaveLength(4);
  });

  it("非对象 fail-closed 与 disabled 空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateRefundEntryClaim(v).ok).toBe(false);
      expect(refundEntryLayout(v)).toEqual([]);
      expect(refundEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateRefundEntryClaim(c).ok).toBe(true);
    expect(refundEntryLayout(c)).toEqual([]);
    expect(refundEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitRefundEntry({
      currentTier: "entry", activeSection: "refund-policy", columns: 1,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.layout).toEqual([
        ["refund-list"], ["refund-detail"], ["refund-policy"],
      ]);
    }
    expect(planCockpitRefundEntry({ activeSection: "refund-apply" }).ok)
      .toBe(false);
    expect(planCockpitRefundEntry({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitRefundEntry(
      { bogus: 1 } as Record<string, unknown>).ok).toBe(false);
    const homo = planCockpitRefundEntry(
      { "currenтTier": "entry" } as Record<string, unknown>);
    expect(homo.ok).toBe(false);
    const quiet = planCockpitRefundEntry({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.summary_zh).toContain("静止");
  });
});

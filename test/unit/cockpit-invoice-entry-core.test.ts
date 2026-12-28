import { describe, expect, it } from "vitest";
import {
  INVOICE_SECTION_IDS,
  INVOICE_TIER_IDS,
  currentInvoiceEntryClaim,
  invoiceEntryLayout,
  invoiceEntrySummary,
  planCockpitInvoiceEntry,
  validateInvoiceEntryClaim,
} from "../../src/lib/cockpit-invoice-entry-core";

const clone = () => structuredClone(currentInvoiceEntryClaim());

describe("cockpit invoice entry core", () => {
  it("当前声明合法, 布局只排可用节, 摘要明标暂无与未开通", () => {
    const c = currentInvoiceEntryClaim();
    expect(validateInvoiceEntryClaim(c)).toEqual({
      ok: true, facade_ready: false, sellable: 0, defects: [],
    });
    expect(invoiceEntryLayout(c)).toEqual([
      ["invoice-list", "invoice-detail"], ["tax-info"],
    ]);
    expect(invoiceEntrySummary(c)).toContain("暂无发票");
    expect(invoiceEntrySummary(c)).toContain("开票未开通");
    expect(c.price).toBeNull();
  });

  it("四档四节逐一与大小写敏感", () => {
    for (const t of INVOICE_TIER_IDS) {
      const c = clone(); c.current_tier = t;
      expect(validateInvoiceEntryClaim(c).ok).toBe(true);
    }
    for (const s of ["invoice-list", "invoice-detail", "tax-info"]) {
      const c = clone(); c.active_section = s;
      expect(validateInvoiceEntryClaim(c).ok).toBe(true);
    }
    const bad = clone(); bad.current_tier = "FREE";
    expect(validateInvoiceEntryClaim(bad).defects)
      .toContain("current-tier-not-allowed");
    const bad2 = clone(); bad2.active_section = "Invoice-List";
    expect(validateInvoiceEntryClaim(bad2).ok).toBe(false);
  });

  it("边界与列数", () => {
    const c = clone(); c.columns = 1;
    expect(invoiceEntryLayout(c)).toEqual([
      ["invoice-list"], ["invoice-detail"], ["tax-info"],
    ]);
    const c4 = clone(); c4.columns = 4;
    c4.invoice_count = 9999; c4.issued_count = 9999; c4.pending_count = 0;
    c4.sections[0].badge_count = 999;
    expect(validateInvoiceEntryClaim(c4).ok).toBe(true);
    expect(invoiceEntrySummary(c4)).toContain("发票9999张");
    const bad = clone(); bad.columns = 5;
    expect(validateInvoiceEntryClaim(bad).defects)
      .toContain("columns-out-of-range");
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of [-1, 10000, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "3", true, null] as unknown[]) {
      const c = clone();
      (c as unknown as Record<string, unknown>).invoice_count = v;
      expect(validateInvoiceEntryClaim(c).ok).toBe(false);
    }
    const c = clone();
    (c.sections[0] as unknown as Record<string, unknown>).badge_count = "1";
    expect(validateInvoiceEntryClaim(c).ok).toBe(false);
  });

  it("计数对版与藏空态拒", () => {
    const c = clone();
    c.invoice_count = 3; c.issued_count = 1; c.pending_count = 1;
    expect(validateInvoiceEntryClaim(c).defects)
      .toContain("invoice-count-mismatch");
    const ok = clone();
    ok.invoice_count = 3; ok.issued_count = 1; ok.pending_count = 2;
    ok.show_empty = false;
    expect(validateInvoiceEntryClaim(ok).ok).toBe(true);
    const hidden = clone(); hidden.show_empty = false;
    expect(validateInvoiceEntryClaim(hidden).defects)
      .toContain("hidden-empty-invoice-claimed");
  });

  it("非 boolean 与未知档节拒", () => {
    const c = clone();
    (c as unknown as Record<string, unknown>).enabled = 1;
    expect(validateInvoiceEntryClaim(c).defects)
      .toContain("enabled-not-boolean");
    const c2 = clone(); c2.active_section = "refund";
    expect(validateInvoiceEntryClaim(c2).ok).toBe(false);
    const c3 = clone();
    (c3.sections[0] as unknown as Record<string, unknown>).locked = "false";
    expect(validateInvoiceEntryClaim(c3).ok).toBe(false);
  });

  it("下载灰锁与当前节锁定拒", () => {
    const c = clone();
    c.sections[3].locked = false; c.sections[3].available = true;
    expect(validateInvoiceEntryClaim(c).defects)
      .toContain("download-section-not-locked:3");
    const c2 = clone(); c2.active_section = "download";
    expect(validateInvoiceEntryClaim(c2).defects)
      .toContain("active-section-locked");
    const c3 = clone();
    c3.sections[0].locked = true; // available 仍 true, 对版错
    expect(validateInvoiceEntryClaim(c3).ok).toBe(false);
  });

  it("会员支付内/不写死/等点头/收款开票未开通钉死", () => {
    for (const [k, v] of [
      ["membership_in_payment", false],
      ["configurable", false],
      ["requires_james_nod", false],
      ["payment_opened", true],
      ["invoicing_opened", true],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateInvoiceEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9.99], ["price", 0],
    ] as const) {
      const c = clone();
      (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateInvoiceEntryClaim(c).ok).toBe(false);
    }
  });

  it("缺失多余同形字零宽全角键拒, 条目级同严", () => {
    const missing = clone() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateInvoiceEntryClaim(missing).defects)
      .toContain("missing:columns");
    const extra = { ...clone(), extra_key: 1 };
    expect(validateInvoiceEntryClaim(extra).ok).toBe(false);
    // 西里尔 т 冒充 t
    const homo = { ...clone(), "currenт_tier": "free" };
    expect(validateInvoiceEntryClaim(homo).ok).toBe(false);
    const zw = { ...clone(), "columns​": 2 };
    expect(validateInvoiceEntryClaim(zw).ok).toBe(false);
    const fw = { ...clone(), "ｃolumns": 2 };
    expect(validateInvoiceEntryClaim(fw).ok).toBe(false);
    const entry = clone();
    (entry.sections[0] as unknown as Record<string, unknown>)["badge_counт"] = 0;
    expect(validateInvoiceEntryClaim(entry).ok).toBe(false);
  });

  it("节顺序标签条数钉死", () => {
    const c = clone();
    [c.sections[0], c.sections[1]] = [c.sections[1], c.sections[0]];
    expect(validateInvoiceEntryClaim(c).ok).toBe(false);
    const c2 = clone(); c2.sections[0].label_zh = "发票";
    expect(validateInvoiceEntryClaim(c2).defects)
      .toContain("entry-label-mismatch:0");
    const c3 = clone(); c3.sections = c3.sections.slice(0, 3);
    expect(validateInvoiceEntryClaim(c3).defects)
      .toContain("sections-not-four");
    expect(INVOICE_SECTION_IDS).toHaveLength(4);
  });

  it("非对象 fail-closed 与 disabled 空布局摘要", () => {
    for (const v of [null, 42, "x", [], undefined]) {
      expect(validateInvoiceEntryClaim(v).ok).toBe(false);
      expect(invoiceEntryLayout(v)).toEqual([]);
      expect(invoiceEntrySummary(v)).toBe("");
    }
    const c = clone(); c.enabled = false;
    expect(validateInvoiceEntryClaim(c).ok).toBe(true);
    expect(invoiceEntryLayout(c)).toEqual([]);
    expect(invoiceEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const ok = planCockpitInvoiceEntry({
      currentTier: "entry", activeSection: "tax-info", columns: 1,
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.price).toBeNull();
      expect(ok.purchasable).toBe(false);
      expect(ok.layout).toEqual([
        ["invoice-list"], ["invoice-detail"], ["tax-info"],
      ]);
    }
    expect(planCockpitInvoiceEntry({ activeSection: "download" }).ok)
      .toBe(false);
    expect(planCockpitInvoiceEntry({ currentTier: "vip" }).ok).toBe(false);
    expect(planCockpitInvoiceEntry(
      { bogus: 1 } as Record<string, unknown>).ok).toBe(false);
    const homo = planCockpitInvoiceEntry(
      { "currenтTier": "entry" } as Record<string, unknown>);
    expect(homo.ok).toBe(false);
    const quiet = planCockpitInvoiceEntry({ reducedMotion: true });
    expect(quiet.ok).toBe(true);
    if (quiet.ok) expect(quiet.summary_zh).toContain("静止");
  });
});

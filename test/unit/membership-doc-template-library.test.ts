import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-doc-template-library.js";
import {
  planDocTemplateLibraryFace, planDocTemplateApply, DOC_TEMPLATES,
} from "../../src/lib/membership-doc-template-library-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger(tier = "entry") {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  if (tier !== "free") {
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z", tier, detailZh: "付费升级", expiresAt: "2027-12-02T00:00:00Z" });
  }
  return rows;
}
const ev = (payload: any, created: number) => ({
  event: "doc_template_applied", payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (ledgerRows: any[], events: any[]) => ({
  prepare: (sql: string) => ({
    bind: (accountId: string) => ({
      all: async () => ({
        results: sql.includes("admin_events")
          ? events
          : ledgerRows.filter((r) => r.account_id === accountId),
      }),
    }),
  }),
});
const events = [
  ev({ template_key: "work_report" }, NOW - 86400000),
  ev({ template_key: "work_report" }, NOW - 3600000),
  ev({ template_key: "ghost_template" }, NOW),
  { event: "doc_template_applied", payload: "not-json", created_at: NOW },
];
const member = { userId: "u1", role: "member" };

describe("document template library face", () => {
  it("categories, tier locks, own usage from ledger", async () => {
    const r: any = await planDocTemplateLibraryFace(
      dbOf(ledger("entry"), events) as any, member, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.total_count).toBe(DOC_TEMPLATES.length);
    expect(r.unlocked_count + r.locked_count).toBe(r.total_count);
    const report = r.templates.find((t: any) => t.template_key === "work_report");
    expect(report).toMatchObject({ unlocked: true, use_count: 2, category: "办公" });
    expect(report.sections_zh.length).toBeGreaterThan(0);
    const contract = r.templates.find((t: any) => t.template_key === "contract_draft");
    expect(contract).toMatchObject({ unlocked: false, locked_reason: "template_tier_locked" });
    expect(contract.sections_zh).toEqual([]);
    expect(r.categories.reduce((a: number, c: any) => a + c.count, 0)).toBe(r.total_count);
    expect(r.templates.some((t: any) => t.kind === "video")).toBe(false);
  });
  it("free tier: basic templates free, paid locked; admin superset all open", async () => {
    const free: any = await planDocTemplateLibraryFace(
      dbOf(ledger("free"), []) as any, member, undefined, NOW);
    expect(free.templates.filter((t: any) => t.unlocked)
      .every((t: any) => t.min_tier === "free")).toBe(true);
    expect(free.unlocked_count).toBeGreaterThan(0);
    const admin: any = await planDocTemplateLibraryFace(
      dbOf(ledger("free"), []) as any, { userId: "root", role: "admin" }, "u1", NOW);
    expect(admin.locked_count).toBe(0);
    const other: any = await planDocTemplateLibraryFace(
      dbOf(ledger(), []) as any, member, "u2", NOW);
    expect(other).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
  });
  it("one-click apply: draft for unlocked, named refusal locked/unknown", async () => {
    const db = dbOf(ledger("entry"), events) as any;
    const ok: any = await planDocTemplateApply(db, member, "project_plan", NOW);
    expect(ok.ok).toBe(true);
    expect(ok.draft.title_zh).toBe("项目计划书");
    expect(ok.draft.body_zh).toContain("里程碑");
    const locked: any = await planDocTemplateApply(db, member, "business_plan", NOW);
    expect(locked).toMatchObject({ ok: false, reason: "template_tier_locked", min_tier: "medium" });
    const unknown: any = await planDocTemplateApply(db, member, "video_template", NOW);
    expect(unknown).toMatchObject({ ok: false, reason: "unknown_template" });
  });
  it("frontend renders backend fields, refuses malformed payloads", () => {
    const good = {
      ok: true, price: null, purchasable: false, current_tier_zh: "入门档",
      summary_zh: "模板2个 · 可用1 · 未解锁1",
      total_count: 2, unlocked_count: 1, locked_count: 1,
      categories: [{ category: "办公", count: 2, unlocked_count: 1 }],
      templates: [
        { template_key: "a", name_zh: "工作汇报", category: "办公", kind: "document",
          min_tier: "free", unlocked: true, use_count: 2 },
        { template_key: "b", name_zh: "合同", category: "办公", kind: "pdf",
          min_tier: "advanced", unlocked: false, use_count: 0 },
      ],
    };
    expect(client.validLibrary(good)).toBe(true);
    expect(client.renderLibrary(good)).toContain("工作汇报");
    expect(client.validLibrary({ ...good, price: 9 })).toBe(false);
    expect(client.validLibrary({ ...good, unlocked_count: 2 })).toBe(false);
  });
});

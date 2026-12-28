import { describe, expect, it } from "vitest";
import {
  planDocTemplateLibraryFace, planDocTemplateApply,
} from "../../src/lib/membership-doc-template-library-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger() {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册" });
  return rows;
}
function dbOf(events: any[], seen?: any) {
  return {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => {
        if (seen && sql.includes("admin_events")) {
          seen.sql = sql; seen.binds = args;
        }
        return {
          all: async () => ({
            results: sql.includes("admin_events")
              ? events
              : ledger().filter((r: any) => r.account_id === args[0]),
          }),
        };
      },
    }),
  };
}

describe("doc template library own face", () => {
  it("inherited/hidden/accessor admin does not impersonate", async () => {
    const inherited: any = Object.create({ role: "admin", userId: "root" });
    const r1: any = await planDocTemplateLibraryFace(
      dbOf([]) as any, inherited, "u1", NOW);
    expect(r1).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    let calls = 0;
    const accessor: any = { userId: "u1" };
    Object.defineProperty(accessor, "role", {
      enumerable: true, get: () => { calls++; return "admin"; },
    });
    const r2: any = await planDocTemplateLibraryFace(
      dbOf([]) as any, accessor, "u1", NOW);
    expect(r2.ok).toBe(true);
    expect(r2.scope).toBe("session_user");
    expect(r2.locked_count).toBeGreaterThan(0);
    expect(calls).toBe(0);
    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role", { value: "admin" });
    const r3: any = await planDocTemplateApply(
      dbOf([]) as any, hidden, "contract_draft", NOW);
    expect(r3).toMatchObject({ ok: false, reason: "template_tier_locked" });
  });
  it("dirty target refused, SQL window binds, polluted rows dropped, astral kept", async () => {
    for (const bad of ["x".repeat(129), "a\uD800b", "a\u0001b", ""]) {
      const r: any = await planDocTemplateLibraryFace(
        dbOf([]) as any, { userId: "u1", role: "member" },
        bad === "" ? " " : bad, NOW);
      expect(r.ok).toBe(false);
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    const seen: any = {};
    const astral = "u1\u{1F600}";
    const events = [
      { event: "doc_template_applied",
        payload: JSON.stringify({ template_key: "work_report" }),
        created_at: NOW + 999999999 },
      { event: "doc_template_applied",
        payload: JSON.stringify({ template_key: "work_report" }),
        created_at: "text" },
      Object.create({ created_at: NOW, payload:
        JSON.stringify({ template_key: "work_report" }) }),
      { event: "doc_template_applied",
        payload: JSON.stringify({ template_key: "work_report" }),
        created_at: NOW - 1000 },
    ];
    const r: any = await planDocTemplateLibraryFace(
      dbOf(events, seen) as any,
      { userId: astral, role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.account_id).toBe(astral);
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds).toEqual([astral, NOW + 60000]);
    const report = r.templates.find(
      (t: any) => t.template_key === "work_report");
    expect(report.use_count).toBe(1);
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });
  it("clean admin still superset, bad clock does not crash", async () => {
    const admin: any = await planDocTemplateLibraryFace(
      dbOf([]) as any, { userId: "root", role: "admin" }, "u1", NOW);
    expect(admin.ok).toBe(true);
    expect(admin.scope).toBe("admin_panel");
    expect(admin.locked_count).toBe(0);
    expect(admin.price).toBeNull();
    expect(admin.purchasable).toBe(false);
    const badClock: any = await planDocTemplateLibraryFace(
      dbOf([]) as any, { userId: "u1", role: "member" },
      undefined, Number.NaN);
    expect(badClock.ok).toBe(true);
    const dirtyKey: any = await planDocTemplateApply(
      dbOf([]) as any, { userId: "u1", role: "member" },
      "work_report\uD800", NOW);
    expect(dirtyKey).toMatchObject({ ok: false, reason: "unknown_template" });
  });
});

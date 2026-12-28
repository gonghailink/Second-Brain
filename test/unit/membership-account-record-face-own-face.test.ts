import { describe, expect, it } from "vitest";
import { planAccountRecordFace } from "../../src/lib/membership-account-record-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

function ledger() {
  let rows: any[] = [];
  const r: any = appendAccountRecord(rows, { accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册" });
  rows = r.ledger;
  return rows;
}
const dbOf = (rows: any[], seen?: any) => ({
  prepare: (sql: string) => { if (seen) seen.sql = sql; return {
    bind: (accountId: string) => ({ all: async () => ({ results: rows.filter((r) => r.account_id === accountId) }) }),
  }; },
});
const NOW = "2026-12-23T00:00:00Z";

describe("account record face own face", () => {
  it("inherited/hidden/accessor admin does not impersonate, getter never called", async () => {
    const db = dbOf(ledger()) as any;
    const inh = Object.create({ role: "admin" }); inh.userId = "u2";
    expect(await planAccountRecordFace(db, inh, "u1", NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const hid: any = { userId: "u2" };
    Object.defineProperty(hid, "role", { value: "admin", enumerable: false });
    expect(await planAccountRecordFace(db, hid, "u1", NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    let calls = 0;
    const acc: any = { userId: "u2" };
    Object.defineProperty(acc, "role", { enumerable: true, get() { calls++; return "admin"; } });
    expect(await planAccountRecordFace(db, acc, "u1", NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    expect(calls).toBe(0);
    const inhId = Object.create({ userId: "u1", role: "admin" });
    expect(await planAccountRecordFace(db, inhId, undefined, NOW))
      .toMatchObject({ ok: false, reason: "cannot_read_other_user" });
  });
  it("dirty target refused named, SQL guard present, clean admin still audits sellable 0", async () => {
    const seen: any = {};
    const db = dbOf(ledger(), seen) as any;
    for (const t of ["x".repeat(129), "a\uD800b", "a\u0001b"]) {
      const r: any = await planAccountRecordFace(db, { userId: "admin1", role: "admin" }, t, NOW);
      expect(r).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    const audit: any = await planAccountRecordFace(db, { userId: "admin1", role: "admin" }, "u1", NOW);
    expect(audit.ok).toBe(true);
    expect(audit.scope).toBe("admin_panel");
    expect(audit.price).toBeNull();
    expect(seen.sql).toContain("seq > 0");
    expect(seen.sql).toContain("length(detail_zh) <= 4096");
    const own: any = await planAccountRecordFace(db, { userId: "u1", role: "member" }, undefined, NOW);
    expect(own.ok).toBe(true);
    expect(own.scope).toBe("session_user");
  });
});

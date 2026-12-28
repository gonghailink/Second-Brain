import { describe, expect, it } from "vitest";
import {
  decideFinanceCenterRecord, planFinanceCenterFace,
} from "../../src/lib/membership-finance-center-face-core";

const ev = (payload: any, created: number) => ({
  payload: JSON.stringify(payload), created_at: created,
});
const events = [
  ev({ entry_id: "f2", category: "expense", title: "房租😀", amount_cents: 30000 }, 200),
  ev({ entry_id: "f1", category: "income", title: "工资", amount_cents: 100000 }, 100),
];
function dbCapture() {
  const seen: any = {};
  const db = {
    prepare: (sql: string) => {
      seen.sql = sql;
      return {
        bind: (...args: unknown[]) => {
          seen.binds = args;
          return { all: async () => ({ results: events }) };
        },
      };
    },
  };
  return { db, seen };
}

describe("finance center own face", () => {
  it("inherited allowed/admin do not impersonate; accessor never invoked", async () => {
    const inheritedVerdict: any = Object.create({ allowed: true });
    expect(decideFinanceCenterRecord(inheritedVerdict, "income", "x", 100))
      .toMatchObject({ ok: false, reason: "finance_center_switch_off" });
    let calls = 0;
    const flipping: any = {};
    Object.defineProperty(flipping, "allowed", {
      enumerable: true, get: () => { calls++; return true; },
    });
    expect(decideFinanceCenterRecord(flipping, "income", "x", 100).ok)
      .toBe(false);
    expect(calls).toBe(0);
    const { db } = dbCapture();
    const inheritedAdmin: any = Object.create({ role: "admin" });
    inheritedAdmin.userId = "u1";
    const r: any = await planFinanceCenterFace(db as any,
      inheritedAdmin, { allowed: false, reason: "switch_off" });
    expect(r.can_record).toBe(false);
    expect(r.entries).toEqual([]);
    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role",
      { enumerable: false, value: "admin" });
    const h: any = await planFinanceCenterFace(db as any, hidden, null);
    expect(h.can_record).toBe(false);
  });
  it("reason echo bounded clean; SQL window and ceiling bind", async () => {
    const { db, seen } = dbCapture();
    const dirty: any = await planFinanceCenterFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "bad\ud800" + "x".repeat(500) });
    expect(dirty.can_record).toBe(false);
    expect(dirty.can_record_reason).toBe("switch_off");
    expect(JSON.stringify(dirty)).not.toContain("�");
    const r: any = await planFinanceCenterFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.can_record).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.balance_cents).toBe(70000);
    expect(r.entries[0].title).toContain("😀");
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds[0]).toBe("u1");
    expect(seen.binds[1]).toBeGreaterThan(Date.now());
    expect(seen.binds[1]).toBeLessThanOrEqual(Date.now() + 60_000);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("clean producer shapes still work; other user refused incl admin", async () => {
    expect(decideFinanceCenterRecord(
      { allowed: true }, "income", "工资😀", 100000))
      .toMatchObject({ ok: true, category: "income" });
    const { db } = dbCapture();
    const a: any = await planFinanceCenterFace(db as any,
      { userId: "root", role: "admin" }, null);
    expect(a.can_record).toBe(true);
    expect(a.can_record_reason).toBe("admin_superset_no_membership_gate");
    const other: any = await planFinanceCenterFace(db as any,
      { userId: "root", role: "admin" }, { allowed: true }, "u1");
    expect(other).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const bad: any = await planFinanceCenterFace(db as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u\ud8002");
    expect(bad).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
  });
});

import { describe, expect, it } from "vitest";
import {
  decideBusinessAssistantDispatch, planBusinessAssistantFace,
} from "../../src/lib/membership-business-assistant-face-core";

const ev = (payload: any, created: number) => ({
  payload: JSON.stringify(payload), created_at: created,
});
const rows = [
  ev({ task_id: "t1", category: "customer", title: "跟进大客户🚀" }, Date.now() - 1000),
];
function dbCapture() {
  const seen: { sql: string; binds: unknown[] } = { sql: "", binds: [] };
  const db = {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => {
        seen.sql = sql; seen.binds = args;
        return { all: async () => ({ results: rows }) };
      },
    }),
  };
  return { db, seen };
}

describe("business assistant own face", () => {
  it("inherited allowed/admin do not impersonate; accessor never invoked", async () => {
    const inheritedVerdict = Object.create({ allowed: true });
    expect(decideBusinessAssistantDispatch(inheritedVerdict, "customer", "x"))
      .toMatchObject({ ok: false, reason: "business_assistant_switch_off" });
    let calls = 0;
    const accessorVerdict: any = {};
    Object.defineProperty(accessorVerdict, "allowed", {
      enumerable: true, get: () => { calls++; return true; },
    });
    expect(decideBusinessAssistantDispatch(accessorVerdict, "customer", "x").ok)
      .toBe(false);
    expect(calls).toBe(0);
    const { db } = dbCapture();
    const inheritedSession: any = Object.create({ role: "admin" });
    inheritedSession.userId = "u1";
    const r: any = await planBusinessAssistantFace(db as any,
      inheritedSession, { allowed: false, reason: "switch_off" }, "u2");
    expect(r).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const hiddenSession: any = { userId: "u1" };
    Object.defineProperty(hiddenSession, "role", { value: "admin" });
    const r2: any = await planBusinessAssistantFace(db as any,
      hiddenSession, { allowed: false }, "u2");
    expect(r2.ok).toBe(false);
  });

  it("dirty reason falls to switch_off; SQL window and payload guard bound", async () => {
    const { db, seen } = dbCapture();
    const dirty: any = await planBusinessAssistantFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "x".repeat(500) + "\ud800" });
    expect(dirty.can_dispatch).toBe(false);
    expect(dirty.can_dispatch_reason).toBe("switch_off");
    expect(JSON.stringify(dirty)).not.toContain("\ufffd");
    const before = Date.now();
    const r: any = await planBusinessAssistantFace(db as any,
      { userId: "u1", role: "member" }, { allowed: true });
    expect(r.can_dispatch).toBe(true);
    expect(r.tasks[0].title).toBe("跟进大客户🚀");
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds[0]).toBe("u1");
    expect(seen.binds[1] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(seen.binds[1] as number).toBeLessThanOrEqual(Date.now() + 60_000);
  });

  it("clean producer shape still dispatches; bad target refused", async () => {
    expect(decideBusinessAssistantDispatch(
      { allowed: true }, "report", "周报🚀"))
      .toMatchObject({ ok: true, title: "周报🚀", price: null });
    const { db } = dbCapture();
    const r: any = await planBusinessAssistantFace(db as any,
      { userId: "u1", role: "admin" }, null, "u\ud8002");
    expect(r).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const ok: any = await planBusinessAssistantFace(db as any,
      { userId: "u1", role: "admin" }, null, "u2");
    expect(ok.can_dispatch_reason).toBe("admin_superset_no_membership_gate");
    expect(ok.price).toBeNull();
    expect(ok.purchasable).toBe(false);
  });
});

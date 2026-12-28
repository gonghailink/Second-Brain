import { describe, expect, it } from "vitest";
import {
  decideCustomerServiceSubmit, planCustomerServiceFace,
} from "../../src/lib/membership-customer-service-face-core";

const ev = (payload: any, created: number) => ({
  payload: JSON.stringify(payload), created_at: created,
});
const events = [
  ev({ ticket_id: "t2", topic: "refund", title: "申请退款😀" }, 200),
  ev({ ticket_id: "t1", topic: "account", title: "会员没开通" }, 100),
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

describe("customer service own face", () => {
  it("inherited allowed/admin do not impersonate; accessor never invoked", async () => {
    const inheritedVerdict: any = Object.create({ allowed: true });
    expect(decideCustomerServiceSubmit(inheritedVerdict, "account", "x"))
      .toMatchObject({ ok: false, reason: "customer_service_switch_off" });
    let calls = 0;
    const flipping: any = {};
    Object.defineProperty(flipping, "allowed", {
      enumerable: true, get: () => { calls++; return true; },
    });
    expect(decideCustomerServiceSubmit(flipping, "account", "x").ok)
      .toBe(false);
    expect(calls).toBe(0);
    const { db } = dbCapture();
    const inheritedAdmin: any = Object.create({ role: "admin" });
    inheritedAdmin.userId = "u1";
    const r: any = await planCustomerServiceFace(db as any,
      inheritedAdmin, { allowed: false, reason: "switch_off" }, "u2");
    expect(r).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role",
      { enumerable: false, value: "admin" });
    const h: any = await planCustomerServiceFace(db as any,
      hidden, null, "u2");
    expect(h.ok).toBe(false);
  });
  it("reason echo bounded clean; SQL window and ceiling bind", async () => {
    const { db, seen } = dbCapture();
    const dirty: any = await planCustomerServiceFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "bad\ud800" + "x".repeat(500) });
    expect(dirty.can_submit).toBe(false);
    expect(dirty.can_submit_reason).toBe("switch_off");
    expect(JSON.stringify(dirty)).not.toContain("\ufffd");
    const r: any = await planCustomerServiceFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.can_submit).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.tickets[0].title).toContain("😀");
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds[0]).toBe("u1");
    expect(seen.binds[1]).toBeGreaterThan(Date.now());
    expect(seen.binds[1]).toBeLessThanOrEqual(Date.now() + 60_000);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("clean producer shapes still work; invalid target refused", async () => {
    expect(decideCustomerServiceSubmit(
      { allowed: true }, "appeal", "申诉😀"))
      .toMatchObject({ ok: true, needs_human_review: true });
    const { db } = dbCapture();
    const a: any = await planCustomerServiceFace(db as any,
      { userId: "root", role: "admin" }, null, "u1");
    expect(a.can_submit).toBe(true);
    expect(a.total_count).toBe(2);
    const bad: any = await planCustomerServiceFace(db as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u\ud8002");
    expect(bad).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
  });
});

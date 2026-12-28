import { describe, expect, it } from "vitest";
import {
  decideMarketingCopyCreate, planMarketingCopyFace,
} from "../../src/lib/membership-marketing-copy-face-core";

const ev = (payload: any, created: number) => ({
  payload: JSON.stringify(payload), created_at: created,
});
const captureDb = (rows: any[], seen: any) => ({
  prepare: (sql: string) => {
    seen.sql = sql;
    return {
      bind: (...args: unknown[]) => {
        seen.binds = args;
        return { all: async () => ({ results: rows }) };
      },
    };
  },
});
const rows = [
  ev({ copy_id: "c1", category: "product", title: "新品文案🚀" }, 100),
];

describe("marketing copy own face", () => {
  it("inherited allowed/admin do not impersonate; accessor never invoked", async () => {
    let calls = 0;
    const verdict: any = Object.create({ allowed: true });
    Object.defineProperty(verdict, "reason", {
      enumerable: true, get() { calls++; return "x"; },
    });
    const session: any = Object.create({ role: "admin", userId: "u9" });
    session.userId = "u1";
    const r: any = await planMarketingCopyFace(
      captureDb(rows, {}) as any, session, verdict);
    expect(r.can_create).toBe(false);
    expect(r.copies).toEqual([]);
    expect(calls).toBe(0);
    expect(decideMarketingCopyCreate(
      Object.create({ allowed: true }) as any, "ad", "稿").ok).toBe(false);
    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role", { value: "admin" });
    const r2: any = await planMarketingCopyFace(
      captureDb(rows, {}) as any, hidden, { allowed: false }, "u2");
    expect(r2.ok).toBe(false);
  });
  it("dirty reason falls to switch_off; SQL window + payload guard; bad target refused", async () => {
    const seen: any = {};
    const r: any = await planMarketingCopyFace(
      captureDb(rows, seen) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "x".repeat(500) });
    expect(r.can_create_reason).toBe("switch_off");
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
    const r2: any = await planMarketingCopyFace(
      captureDb(rows, seen) as any,
      { userId: "u1", role: "admin" }, { allowed: false });
    expect(r2.can_create).toBe(true);
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds[0]).toBe("u1");
    expect(seen.binds[1]).toBeGreaterThan(Date.now());
    expect(seen.binds[1]).toBeLessThanOrEqual(Date.now() + 60000);
    expect(r2.copies[0].title).toBe("新品文案🚀");
    for (const bad of ["", "x".repeat(129), "a\ud800b", "a b\u0001"]) {
      const rb: any = await planMarketingCopyFace(
        captureDb(rows, {}) as any,
        { userId: "u1", role: "admin" }, { allowed: true }, bad);
      expect(rb.ok).toBe(false);
      expect(rb.reason).toBe("cannot_read_other_user");
    }
  });
  it("clean producer shape still creates and lists", async () => {
    const r: any = await planMarketingCopyFace(
      captureDb(rows, {}) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.can_create).toBe(true);
    expect(r.total_count).toBe(1);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(decideMarketingCopyCreate(
      { allowed: true }, "ad", "广告稿🚀"))
      .toMatchObject({ ok: true, category: "ad" });
  });
});

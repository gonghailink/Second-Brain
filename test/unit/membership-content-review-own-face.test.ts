import { describe, expect, it } from "vitest";
import {
  decideContentReviewDecision, decideContentReviewSubmit,
  planContentReviewFace,
} from "../../src/lib/membership-content-review-face-core";

const ev = (event: string, payload: any, created: number) => ({
  event, payload: JSON.stringify(payload), created_at: created,
});
const rows = [
  ev("content_review_submitted",
    { review_id: "r1", category: "document", title: "新品文案🚀" },
    Date.now() - 1000),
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

describe("content review own face", () => {
  it("inherited allowed/admin/submission do not impersonate; accessor never invoked", async () => {
    const inheritedVerdict = Object.create({ allowed: true });
    expect(decideContentReviewSubmit(inheritedVerdict, "document", "x"))
      .toMatchObject({ ok: false, reason: "content_review_switch_off" });
    let calls = 0;
    const accessorVerdict: any = {};
    Object.defineProperty(accessorVerdict, "allowed", {
      enumerable: true, get: () => { calls++; return true; },
    });
    expect(decideContentReviewSubmit(accessorVerdict, "document", "x").ok)
      .toBe(false);
    expect(calls).toBe(0);
    // Inherited admin cannot decide; inherited pending/submitter
    // cannot fake a decidable submission for a real admin.
    const inheritedSession: any = Object.create({ role: "admin" });
    inheritedSession.userId = "boss";
    expect(decideContentReviewDecision(inheritedSession,
      { review_id: "r1", submitter_id: "u1", status: "pending" }, "approved"))
      .toMatchObject({ ok: false, reason: "admin_only" });
    const inheritedSub: any = Object.create(
      { submitter_id: "u1", status: "pending" });
    inheritedSub.review_id = "r1";
    expect(decideContentReviewDecision(
      { userId: "boss", role: "admin" }, inheritedSub, "approved").ok)
      .toBe(false);
    const hiddenSession: any = { userId: "u1" };
    Object.defineProperty(hiddenSession, "role", { value: "admin" });
    const { db } = dbCapture();
    const r: any = await planContentReviewFace(db as any,
      hiddenSession, { allowed: false }, "u2");
    expect(r).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
  });

  it("dirty reason falls to switch_off; SQL window and payload guard bound", async () => {
    const { db, seen } = dbCapture();
    const dirty: any = await planContentReviewFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "x".repeat(500) + "\ud800" });
    expect(dirty.can_submit).toBe(false);
    expect(dirty.can_submit_reason).toBe("switch_off");
    expect(JSON.stringify(dirty)).not.toContain("\ufffd");
    const before = Date.now();
    const r: any = await planContentReviewFace(db as any,
      { userId: "u1", role: "member" }, { allowed: true });
    expect(r.can_submit).toBe(true);
    expect(r.submissions[0].title).toBe("新品文案🚀");
    expect(JSON.stringify(r)).not.toContain("\ufffd");
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds[0]).toBe("u1");
    expect(seen.binds[1]).toBe("u1");
    const ceiling = seen.binds[2] as number;
    expect(ceiling).toBeGreaterThanOrEqual(before + 60_000);
    expect(ceiling).toBeLessThanOrEqual(Date.now() + 60_000);
  });

  it("clean producer shapes still submit, decide and list; bad target refused", async () => {
    expect(decideContentReviewSubmit(
      { allowed: true }, "shop", "  店铺标题🚀 "))
      .toMatchObject({ ok: true, category: "shop", price: null });
    expect(decideContentReviewDecision(
      { userId: "boss", role: "admin" },
      { review_id: "r1", submitter_id: "u1", status: "pending" },
      "approved"))
      .toMatchObject({ ok: true, review_id: "r1", price: null });
    expect(decideContentReviewDecision(
      { userId: "u1", role: "admin" },
      { review_id: "r1", submitter_id: "u1", status: "pending" },
      "approved"))
      .toMatchObject({ ok: false, reason: "cannot_review_own_content" });
    const { db } = dbCapture();
    const bad: any = await planContentReviewFace(db as any,
      { userId: "boss", role: "admin" }, { allowed: true },
      "x".repeat(200));
    expect(bad).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const r: any = await planContentReviewFace(db as any,
      { userId: "boss", role: "admin" }, { allowed: false }, "u1");
    expect(r.ok).toBe(true);
    expect(r.can_submit_reason).toBe("admin_superset_no_membership_gate");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
});

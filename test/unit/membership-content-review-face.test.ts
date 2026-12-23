import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-content-review.js";
import {
  decideContentReviewDecision, decideContentReviewSubmit,
  planContentReviewFace,
} from "../../src/lib/membership-content-review-face-core";

const ev = (event: string, payload: any, created: number) => ({
  event, payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({
    bind: () => ({ all: async () => ({ results: events }) }),
  }),
});
const events = [
  ev("content_review_submitted",
    { review_id: "r1", category: "document", title: "方案稿" }, 100),
  ev("content_review_submitted",
    { review_id: "r2", category: "ad", title: "广告稿" }, 200),
  ev("content_review_decided",
    { review_id: "r1", submitter_id: "u1", decision: "approved" }, 300),
  ev("content_review_submitted",
    { review_id: "r1", category: "document", title: "方案稿" }, 400),
  { event: "content_review_submitted", payload: "bad", created_at: 500 },
  ev("content_review_decided",
    { review_id: "r9", submitter_id: "u1", decision: "rejected" }, 600),
];

describe("content review switch face", () => {
  it("switch on: own submissions, status and counts", async () => {
    const r: any = await planContentReviewFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.can_submit).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.counts).toMatchObject({ pending: 1, approved: 1, rejected: 0 });
    expect(r.submissions.find((s: any) => s.review_id === "r1").status)
      .toBe("approved");
    expect(r.categories.length).toBe(5);
  });
  it("switch off: preview only, submit refused named", async () => {
    const r: any = await planContentReviewFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "switch_off" });
    expect(r.can_submit).toBe(false);
    expect(r.submissions).toEqual([]);
    expect(decideContentReviewSubmit(
      { allowed: false, reason: "switch_off" }, "document", "x"))
      .toMatchObject({ ok: false, reason: "content_review_switch_off" });
  });
  it("submit gate: bad category/title/non-boolean fail-closed", () => {
    expect(decideContentReviewSubmit({ allowed: true }, "video", "x").ok)
      .toBe(false);
    expect(decideContentReviewSubmit({ allowed: true }, "ad", " ").ok)
      .toBe(false);
    expect(decideContentReviewSubmit({ allowed: "yes" }, "ad", "x").ok)
      .toBe(false);
    expect(decideContentReviewSubmit({ allowed: true }, "shop", "商品页"))
      .toMatchObject({ ok: true, category: "shop" });
  });
  it("decision: admin only, no self-review, no re-decide", () => {
    const sub = { review_id: "r2", submitter_id: "u1", status: "pending" };
    expect(decideContentReviewDecision(
      { userId: "u2", role: "member" }, sub, "approved"))
      .toMatchObject({ ok: false, reason: "admin_only" });
    expect(decideContentReviewDecision(
      { userId: "u1", role: "admin" }, sub, "approved"))
      .toMatchObject({ ok: false, reason: "cannot_review_own_content" });
    expect(decideContentReviewDecision(
      { userId: "a1", role: "admin" },
      { ...sub, status: "approved" }, "rejected"))
      .toMatchObject({ ok: false, reason: "already_decided" });
    expect(decideContentReviewDecision(
      { userId: "a1", role: "admin" }, sub, "maybe").ok).toBe(false);
    expect(decideContentReviewDecision(
      { userId: "a1", role: "admin" }, sub, "rejected"))
      .toMatchObject({ ok: true, decision: "rejected" });
  });
  it("other user refused; frontend fail-closed", async () => {
    const r: any = await planContentReviewFace(dbOf(events) as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(r.ok).toBe(false);
    expect(client.validFace({ ok: true, price: 9 })).toBe(false);
  });
});

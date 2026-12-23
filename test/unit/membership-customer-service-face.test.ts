import { describe, expect, it } from "vitest";
import {
  decideCustomerServiceSubmit, planCustomerServiceFace,
} from "../../src/lib/membership-customer-service-face-core";

const ev = (payload: any, created: number) => ({
  event: "customer_service_ticket_submitted",
  payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({
    bind: () => ({ all: async () => ({ results: events }) }),
  }),
});
const events = [
  ev({ ticket_id: "t1", topic: "account", title: "会员没开通" }, 100),
  ev({ ticket_id: "t2", topic: "refund", title: "申请退款" }, 200),
  ev({ ticket_id: "t1", topic: "account", title: "会员没开通" }, 300),
  { event: "customer_service_ticket_submitted", payload: "bad", created_at: 400 },
  ev({ ticket_id: "t3", topic: "video", title: "x" }, 500),
];

describe("customer service switch face", () => {
  it("switch on: topics, own tickets, counts, escalation flags", async () => {
    const r: any = await planCustomerServiceFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.can_submit).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.topics.length).toBe(5);
    expect(r.counts.refund).toBe(1);
    const refund = r.tickets.find((t: any) => t.topic === "refund");
    expect(refund.needs_human_review).toBe(true);
  });
  it("switch off: preview only, submit refused named", async () => {
    const r: any = await planCustomerServiceFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "switch_off" });
    expect(r.can_submit).toBe(false);
    expect(r.tickets).toEqual([]);
    expect(decideCustomerServiceSubmit(
      { allowed: false, reason: "switch_off" }, "account", "x"))
      .toMatchObject({ ok: false, reason: "customer_service_switch_off" });
  });
  it("submit gate: bad topic/title/non-boolean fail-closed", () => {
    expect(decideCustomerServiceSubmit(
      { allowed: true }, "video", "x").ok).toBe(false);
    expect(decideCustomerServiceSubmit(
      { allowed: true }, "appeal", "  ").ok).toBe(false);
    expect(decideCustomerServiceSubmit(
      { allowed: "yes" }, "account", "x").ok).toBe(false);
    expect(decideCustomerServiceSubmit(
      { allowed: true }, "appeal", "申诉解封"))
      .toMatchObject({ ok: true, topic: "appeal", needs_human_review: true });
    expect(decideCustomerServiceSubmit(
      { allowed: true }, "account", "问档位"))
      .toMatchObject({ ok: true, needs_human_review: false });
  });
  it("other user refused, admin superset", async () => {
    const r: any = await planCustomerServiceFace(dbOf(events) as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(r).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const a: any = await planCustomerServiceFace(dbOf(events) as any,
      { userId: "root", role: "admin" }, null, "u1");
    expect(a.can_submit).toBe(true);
    expect(a.total_count).toBe(2);
  });
});

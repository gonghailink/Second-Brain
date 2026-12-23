import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-business-assistant.js";
import {
  decideBusinessAssistantDispatch, planBusinessAssistantFace,
} from "../../src/lib/membership-business-assistant-face-core";

const ev = (payload: any, created: number) => ({
  payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({ bind: () => ({ all: async () => ({ results: events }) }) }),
});
const events = [
  ev({ task_id: "t1", category: "customer", title: "跟进大客户" }, 100),
  ev({ task_id: "t2", category: "finance", title: "月末对账" }, 200),
  ev({ task_id: "t1", category: "customer", title: "跟进大客户" }, 300),
  { payload: "bad", created_at: 400 },
  ev({ task_id: "t3", category: "video", title: "剪视频" }, 500),
];

describe("business assistant switch face", () => {
  it("switch on: categories, own tasks, counts", async () => {
    const r: any = await planBusinessAssistantFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.can_dispatch).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.categories.length).toBe(6);
    expect(r.counts.customer).toBe(1);
    expect(r.tasks[0].title).toBe("跟进大客户");
  });
  it("switch off: preview only, dispatch refused named", async () => {
    const r: any = await planBusinessAssistantFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "switch_off" });
    expect(r.can_dispatch).toBe(false);
    expect(r.tasks).toEqual([]);
    expect(decideBusinessAssistantDispatch(
      { allowed: false }, "customer", "x"))
      .toMatchObject({ ok: false, reason: "business_assistant_switch_off" });
  });
  it("gate: bad category/title/non-bool fail-closed", () => {
    expect(decideBusinessAssistantDispatch({ allowed: true }, "video", "x").ok).toBe(false);
    expect(decideBusinessAssistantDispatch({ allowed: true }, "order", " ").ok).toBe(false);
    expect(decideBusinessAssistantDispatch({ allowed: "yes" }, "order", "x").ok).toBe(false);
    expect(decideBusinessAssistantDispatch({ allowed: true }, "report", "周报"))
      .toMatchObject({ ok: true, category: "report" });
  });
  it("other user refused; frontend fail-closed", async () => {
    const r: any = await planBusinessAssistantFace(dbOf(events) as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(r.ok).toBe(false);
    expect(client.validFace({ ok: true, price: 9 })).toBe(false);
  });
});

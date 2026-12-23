import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-finance-center.js";
import {
  decideFinanceCenterRecord, planFinanceCenterFace,
} from "../../src/lib/membership-finance-center-face-core";

const ev = (payload: any, created: number) => ({
  payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({ bind: () => ({ all: async () => ({ results: events }) }) }),
});
const events = [
  ev({ entry_id: "f1", category: "income", title: "工资", amount_cents: 100000 }, 100),
  ev({ entry_id: "f2", category: "expense", title: "房租", amount_cents: 30000 }, 200),
  ev({ entry_id: "f1", category: "income", title: "工资", amount_cents: 100000 }, 300),
  { payload: "bad", created_at: 400 },
  ev({ entry_id: "f3", category: "expense", title: "坏账", amount_cents: -5 }, 500),
  ev({ entry_id: "f4", category: "video", title: "剪视频", amount_cents: 100 }, 600),
];

describe("finance center switch face", () => {
  it("switch on: own entries, income/expense/balance totals", async () => {
    const r: any = await planFinanceCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.can_record).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.categories.length).toBe(6);
    expect(r.income_cents).toBe(100000);
    expect(r.expense_cents).toBe(30000);
    expect(r.balance_cents).toBe(70000);
    expect(r.counts.income).toBe(1);
  });
  it("switch off: preview only, record refused named", async () => {
    const r: any = await planFinanceCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "switch_off" });
    expect(r.can_record).toBe(false);
    expect(r.entries).toEqual([]);
    expect(r.balance_cents).toBe(0);
    expect(decideFinanceCenterRecord({ allowed: false }, "income", "x", 100))
      .toMatchObject({ ok: false, reason: "finance_center_switch_off" });
  });
  it("gate: bad category/title/amount/non-bool fail-closed", () => {
    expect(decideFinanceCenterRecord({ allowed: true }, "video", "x", 100).ok).toBe(false);
    expect(decideFinanceCenterRecord({ allowed: true }, "income", " ", 100).ok).toBe(false);
    expect(decideFinanceCenterRecord({ allowed: true }, "income", "x", 0).ok).toBe(false);
    expect(decideFinanceCenterRecord({ allowed: true }, "income", "x", 1.5).ok).toBe(false);
    expect(decideFinanceCenterRecord({ allowed: "yes" }, "income", "x", 100).ok).toBe(false);
    expect(decideFinanceCenterRecord({ allowed: true }, "budget", "月预算", 500000))
      .toMatchObject({ ok: true, category: "budget", amount_cents: 500000 });
  });
  it("other user refused incl admin; frontend fail-closed", async () => {
    const r: any = await planFinanceCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(r.ok).toBe(false);
    const a: any = await planFinanceCenterFace(dbOf(events) as any,
      { userId: "admin1", role: "admin" }, { allowed: true }, "u2");
    expect(a.ok).toBe(false);
    expect(client.validFace({ ok: true, price: 9 })).toBe(false);
  });
});

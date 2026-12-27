import { describe, expect, it } from "vitest";
import {
  applyMemberRefund,
  applyMemberWebhook,
  createMemberOrder,
  createMemberRenewal,
  memberEntitlement,
  type MemberContractConfig,
  type MemberLedger,
} from "../../src/lib/member-contract-core";

const cfg: MemberContractConfig = {
  catalog: [
    { tier: "free", priceCents: 0, currency: "USD", switches: ["basic"] },
    { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] },
    { tier: "high", priceCents: 7000, currency: "USD", switches: ["basic", "data1", "api"] },
  ],
  sellable: 0,
  charging: false,
  hardOff: ["matrix_social", "call"],
  neverSold: ["strategist_api"],
  graceDays: 7,
};
const open: MemberContractConfig = { ...cfg, sellable: 1, charging: true };
const empty: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map() };
const paid = applyMemberWebhook(
  cfg, empty,
  { id: "e1", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500 },
  true, 100,
).next;

describe("member four-face contract", () => {
  it("order refuses while sellable=0, grants nothing", () => {
    const r = createMemberOrder(cfg, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k1" });
    expect(r).toEqual({ ok: false, reason: "sellable_closed", granted: false });
  });
  it("order unknown tier refused", () => {
    expect(createMemberOrder(open, { userId: "u1", tier: "nope", period: "month", idempotencyKey: "k" }).ok).toBe(false);
  });
  it("order open: config amount, token_only, granted false", () => {
    const r = createMemberOrder(open, { userId: "u1", tier: "entry", period: "year", idempotencyKey: "k" });
    expect(r.ok && r.amountCents).toBe(1500);
    expect(r.ok && r.card).toBe("token_only");
    expect(r.ok && r.granted).toBe(false);
  });
  it("webhook bad signature refused, state untouched", () => {
    const r = applyMemberWebhook(cfg, empty, { id: "e9", type: "payment_succeeded", userId: "u1", tier: "entry" }, false, 100);
    expect(r.ok).toBe(false);
    expect(r.next.subscriptions.size).toBe(0);
  });
  it("webhook payment activates tier, ledger first", () => {
    expect(paid.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active" });
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "api", false, 100)).toBe(false);
  });
  it("webhook duplicate deduped once", () => {
    const r = applyMemberWebhook(cfg, paid, { id: "e1", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000 }, true, 101);
    expect(r.dedup).toBe(true);
    expect(r.next.subscriptions.get("u1")?.tier).toBe("entry");
  });
  it("webhook amount mismatch refused", () => {
    const r = applyMemberWebhook(cfg, empty, { id: "e2", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1 }, true, 100);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("amount_mismatch");
  });
  it("renew refuses closed, no mandate, no subscription", () => {
    expect(createMemberRenewal(cfg, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" })).toEqual({ ok: false, reason: "sellable_closed" });
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: null, idempotencyKey: "k" })).toEqual({ ok: false, reason: "no_mandate" });
    expect(createMemberRenewal(open, empty, { userId: "u9", mandateToken: "tok", idempotencyKey: "k" })).toEqual({ ok: false, reason: "no_active_subscription" });
  });
  it("renew open: off-session MIT token only", () => {
    const r = createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" });
    expect(r.ok && r.mode).toBe("off_session_mit");
    expect(r.ok && r.amountCents).toBe(1500);
  });
  it("refund enters grace, never deletes data", () => {
    const r = applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r1", amountCents: 1500 }, 110);
    expect(r).toEqual({ ok: true, status: "grace", graceUntilDay: 117, deleteData: false });
  });
  it("grace entitlement expires after grace day", () => {
    const g = applyMemberWebhook(cfg, paid, { id: "e3", type: "refund", userId: "u1" }, true, 110).next;
    expect(memberEntitlement(cfg, g, "u1", "data1", false, 117)).toBe(true);
    expect(memberEntitlement(cfg, g, "u1", "data1", false, 118)).toBe(false);
  });
  it("webhook payment without exact amount never activates", () => {
    for (const ev of [
      { id: "n1", type: "payment_succeeded" as const, userId: "u2", tier: "entry" },
      { id: "n2", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500.5 },
    ]) {
      const r = applyMemberWebhook(cfg, empty, ev, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
    }
    const unpriced: MemberContractConfig = {
      ...cfg,
      catalog: [{ tier: "entry", priceCents: null, currency: "USD", switches: ["data1"] }],
    };
    expect(applyMemberWebhook(unpriced, empty, { id: "n3", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 0 }, true, 100).ok).toBe(false);
  });
  it("webhook blank event/user id refused, ledger untouched", () => {
    for (const ev of [
      { id: " ", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500 },
      { id: "n4", type: "payment_succeeded" as const, userId: "", tier: "entry", amountCents: 1500 },
    ]) {
      const r = applyMemberWebhook(cfg, empty, ev, true, 100);
      expect(r).toMatchObject({ ok: false, reason: "bad_event", ledgerFirst: false });
      expect(r.next).toBe(empty);
    }
  });
  it("grace never re-extended, ended never resurrected", () => {
    const grace: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "grace" as const, graceUntilDay: 107 }]]) };
    const r = applyMemberWebhook(cfg, grace, { id: "n5", type: "cancel", userId: "u1" }, true, 200);
    expect(r.next.subscriptions.get("u1")?.graceUntilDay).toBe(107);
    expect(applyMemberRefund(cfg, grace, { userId: "u1", eventId: "rn1", amountCents: 1500 }, 200).ok).toBe(false);
    const ended: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "ended" as const }]]) };
    expect(applyMemberRefund(cfg, ended, { userId: "u1", eventId: "rn2", amountCents: 1500 }, 200)).toEqual({ ok: false, reason: "no_active_subscription" });
    expect(applyMemberWebhook(cfg, ended, { id: "n6", type: "refund", userId: "u1" }, true, 200).next.subscriptions.get("u1")?.status).toBe("ended");
  });
  it("refund bad amount or blank event refused", () => {
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "rn3", amountCents: -1 }, 110)).toEqual({ ok: false, reason: "amount_mismatch" });
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: " ", amountCents: 1500 }, 110)).toEqual({ ok: false, reason: "bad_event" });
  });
  it("NaN grace day never entitles forever", () => {
    const bad: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "grace" as const, graceUntilDay: NaN }]]) };
    expect(memberEntitlement(cfg, bad, "u1", "data1", false, 99999)).toBe(false);
    const badCfg = { ...cfg, graceDays: NaN };
    const g = applyMemberWebhook(badCfg, paid, { id: "n7", type: "refund", userId: "u1" }, true, 110).next;
    expect(g.subscriptions.get("u1")?.graceUntilDay).toBe(110);
  });
  it("hard-off and never-sold closed even for admin", () => {
    expect(memberEntitlement(cfg, paid, "u1", "matrix_social", true, 100)).toBe(false);
    expect(memberEntitlement(cfg, paid, "u1", "call", true, 100)).toBe(false);
    expect(memberEntitlement(cfg, paid, "u1", "strategist_api", true, 100)).toBe(false);
    expect(memberEntitlement(cfg, paid, "u1", "api", true, 100)).toBe(true);
  });
});

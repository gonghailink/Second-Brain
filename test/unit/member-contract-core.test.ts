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
  { id: "e1", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 },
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
    expect(paid.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active", paidThroughDay: 130 });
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
    expect(createMemberRenewal(cfg, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110)).toEqual({ ok: false, reason: "sellable_closed" });
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: null, idempotencyKey: "k" }, 110)).toEqual({ ok: false, reason: "no_mandate" });
    expect(createMemberRenewal(open, empty, { userId: "u9", mandateToken: "tok", idempotencyKey: "k" }, 110)).toEqual({ ok: false, reason: "no_active_subscription" });
  });
  it("renew open: off-session MIT token only", () => {
    const r = createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110);
    expect(r.ok && r.mode).toBe("off_session_mit");
    expect(r.ok && r.amountCents).toBe(1500);
  });
  it("refund enters grace, never deletes data", () => {
    const r = applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r1", amountCents: 1500 }, 110);
    expect(r).toEqual({ ok: true, status: "grace", graceUntilDay: 117, deleteData: false, userId: "u1", eventId: "r1", tier: "entry", amountCents: 1500, currency: "USD" });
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

describe("member contract honesty gate (body33)", () => {
  it("order refuses fractional cents, bad currency, blank identity, bad period, truthy charging", () => {
    const frac = { ...open, catalog: [{ tier: "entry", priceCents: 1500.5, currency: "USD", switches: ["data1"] }] };
    expect(createMemberOrder(frac, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
    const badCur = { ...open, catalog: [{ tier: "entry", priceCents: 1500, currency: " ", switches: ["data1"] }] };
    expect(createMemberOrder(badCur, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
    expect(createMemberOrder(open, { userId: " ", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "" }).ok).toBe(false);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "weekly" as never, idempotencyKey: "k" }).ok).toBe(false);
    expect(createMemberOrder({ ...open, charging: "yes" as never }, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k" }))
      .toEqual({ ok: false, reason: "charging_closed", granted: false });
    const dup = { ...open, catalog: [
      { tier: "entry", priceCents: 1500, currency: "USD", switches: ["data1"] },
      { tier: "entry", priceCents: 1, currency: "USD", switches: ["data1"] },
    ] };
    expect(createMemberOrder(dup, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
  });
  it("renewal refuses negative/fractional price, blank mandate, unknown sub status", () => {
    const neg = { ...open, catalog: [{ tier: "entry", priceCents: -1500, currency: "USD", switches: ["data1"] }] };
    expect(createMemberRenewal(neg, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110).ok).toBe(false);
    const frac = { ...open, catalog: [{ tier: "entry", priceCents: 1500.5, currency: "USD", switches: ["data1"] }] };
    expect(createMemberRenewal(frac, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110).ok).toBe(false);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "  ", idempotencyKey: "k" }, 110))
      .toEqual({ ok: false, reason: "no_mandate" });
    const weird: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "trial" as never }]]) };
    expect(createMemberRenewal(open, weird, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110).ok).toBe(false);
  });
  it("entitlement: truthy admin, unknown status, NaN today never grant", () => {
    expect(memberEntitlement(cfg, paid, "u1", "api", "yes" as never, 100)).toBe(false);
    const weird: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "trial" as never }]]) };
    expect(memberEntitlement(cfg, weird, "u1", "data1", false, 100)).toBe(false);
    const grace: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "grace" as const, graceUntilDay: 107 }]]) };
    expect(memberEntitlement(cfg, grace, "u1", "data1", false, NaN)).toBe(false);
    expect(memberEntitlement({ ...cfg, hardOff: "call" as never }, paid, "u1", "data1", false, 100)).toBe(false);
  });
  it("webhook truthy signature and NaN day refused; refund over paid refused", () => {
    const r = applyMemberWebhook(cfg, empty, { id: "x1", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500 }, "yes" as never, 100);
    expect(r).toMatchObject({ ok: false, reason: "bad_signature" });
    expect(r.next.subscriptions.size).toBe(0);
    const r2 = applyMemberWebhook(cfg, paid, { id: "x2", type: "refund", userId: "u1" }, true, NaN);
    expect(r2.ok).toBe(false);
    expect(r2.next.subscriptions.get("u1")?.status).toBe("active");
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "rx1", amountCents: 999999 }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "rx2", amountCents: 1500 }, NaN).ok).toBe(false);
  });
});

describe("member contract canonical identity gate (body34)", () => {
  it("padded event id cannot bypass dedup, padded user creates no shadow sub", () => {
    const dup = applyMemberWebhook(cfg, paid, { id: " e1 ", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000 }, true, 101);
    expect(dup.ok).toBe(false);
    expect(dup.next.subscriptions.get("u1")?.tier).toBe("entry");
    const shadow = applyMemberWebhook(cfg, empty, { id: "s1", type: "payment_succeeded", userId: " u1 ", tier: "entry", amountCents: 1500 }, true, 100);
    expect(shadow.ok).toBe(false);
    expect(shadow.next.subscriptions.size).toBe(0);
    expect(createMemberOrder(open, { userId: " u1", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
    expect(applyMemberRefund(cfg, paid, { userId: "u1 ", eventId: "r9", amountCents: 1500 }, 110).ok).toBe(false);
  });
  it("padded reserved names never open, even for admin", () => {
    expect(memberEntitlement({ ...cfg, hardOff: [" call "] }, paid, "u1", "call", true, 100)).toBe(false);
    expect(memberEntitlement({ ...cfg, neverSold: [" strategist_api"] }, paid, "u1", "strategist_api", true, 100)).toBe(false);
    expect(memberEntitlement(cfg, paid, "u1", " call ", true, 100)).toBe(false);
    expect(memberEntitlement(cfg, paid, "u1", "Call", true, 100)).toBe(false);
    const paddedSwitch = { ...cfg, catalog: [{ tier: "entry", priceCents: 1500, currency: "USD", switches: [" data1"] }] };
    expect(memberEntitlement(paddedSwitch, paid, "u1", "data1", false, 100)).toBe(false);
    const dupSwitch = { ...cfg, catalog: [{ tier: "entry", priceCents: 1500, currency: "USD", switches: ["data1", "data1"] }] };
    expect(memberEntitlement(dupSwitch, paid, "u1", "data1", false, 100)).toBe(false);
  });
  it("malformed ledger fails closed on every face, never throws", () => {
    const badLedgers = [
      null, undefined, {}, { seenEventIds: [], subscriptions: new Map() },
      { seenEventIds: new Set(), subscriptions: {} },
      { seenEventIds: new Set(), subscriptions: new Map([["u1", null]]) },
    ] as never[];
    for (const bad of badLedgers) {
      expect(() => applyMemberWebhook(cfg, bad, { id: "z1", type: "refund", userId: "u1" }, true, 100)).not.toThrow();
      expect(applyMemberWebhook(cfg, bad, { id: "z1", type: "refund", userId: "u1" }, true, 100).ok).toBe(false);
      expect(createMemberRenewal(open, bad, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110).ok).toBe(false);
      expect(applyMemberRefund(cfg, bad, { userId: "u1", eventId: "z2", amountCents: 1500 }, 100).ok).toBe(false);
      expect(memberEntitlement(cfg, bad, "u1", "data1", false, 100)).toBe(false);
    }
    // honest ledger still works
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
});

describe("member contract reserved floor + idempotency echo gate (body35)", () => {
  it("reserved switches stay closed even when config lists are empty", () => {
    const bare = { ...cfg, hardOff: [], neverSold: [] };
    for (const sw of ["matrix", "call", "strategist_api", "matrix_social", "matrix_group_chat"]) {
      expect(memberEntitlement(bare, paid, "u1", sw, true, 100)).toBe(false);
      expect(memberEntitlement(bare, paid, "u1", sw, false, 100)).toBe(false);
    }
    // a tier carrying a reserved switch is malformed on every face
    const polluted = { ...open, hardOff: [], neverSold: [], catalog: [
      { tier: "entry", priceCents: 1500, currency: "USD", switches: ["data1", "call"] },
    ] };
    expect(memberEntitlement(polluted, paid, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberOrder(polluted, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
    expect(createMemberRenewal(polluted, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110).ok).toBe(false);
    // honest config still works
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
  it("order and renewal intents carry the exact idempotency key downstream", () => {
    const o = createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "ord-123" });
    expect(o.ok && o.metadata.idempotencyKey).toBe("ord-123");
    const o2 = createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "ord-123" });
    expect(o2).toEqual(o);
    const r = createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "ren-9" }, 110);
    expect(r.ok && r.idempotencyKey).toBe("ren-9");
  });
});

describe("member contract mandate echo + safe money gate (body36)", () => {
  it("renewal intent carries exact mandate token and identity downstream", () => {
    const r = createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok_abc-123", idempotencyKey: "ren-10" }, 110);
    expect(r.ok && r.mandateToken).toBe("tok_abc-123");
    expect(r.ok && r.userId).toBe("u1");
    expect(r.ok && r.tier).toBe("entry");
    for (const bad of [" tok_abc-123", "tok_abc-123 ", "tok abc", "tok\nabc"]) {
      expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: bad, idempotencyKey: "k" }, 110))
        .toEqual({ ok: false, reason: "no_mandate" });
    }
  });
  it("unsafe-integer price and grace config never mint unsafe money or eternal grace", () => {
    const huge = { ...open, catalog: [{ tier: "entry", priceCents: Number.MAX_SAFE_INTEGER + 1, currency: "USD", switches: ["data1"] }] };
    expect(createMemberOrder(huge, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
    expect(createMemberRenewal(huge, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k" }, 110).ok).toBe(false);
    const eternal = { ...cfg, graceDays: Number.MAX_SAFE_INTEGER };
    const g = applyMemberWebhook(eternal, paid, { id: "g36", type: "refund", userId: "u1" }, true, 110).next;
    expect(g.subscriptions.get("u1")?.graceUntilDay).toBe(110);
    expect(applyMemberRefund(eternal, paid, { userId: "u1", eventId: "rg36", amountCents: 1500 }, 110))
      .toMatchObject({ ok: true, graceUntilDay: 110 });
  });
});

describe("member contract paid-through expiry gate (body37)", () => {
  it("payment without a current paid-through day never activates; active entitlement expires after grace", () => {
    for (const ev of [
      { id: "p1", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500 },
      { id: "p2", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 99 },
      { id: "p3", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130.5 },
    ]) {
      const r = applyMemberWebhook(cfg, empty, ev, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
    }
    // paid through day 130, graceDays=7: entitled to 137, reclaimed 138
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 130)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 138)).toBe(false);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 99999)).toBe(false);
    // legacy active row with no paid-through day never entitles forever
    const legacy: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "active" as const }]]) };
    expect(memberEntitlement(cfg, legacy, "u1", "data1", false, 100)).toBe(false);
  });
  it("a later payment never shortens the paid-through day on record", () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "p4", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const shorten = applyMemberWebhook(cfg, high,
      { id: "p5", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 101);
    expect(shorten.ok).toBe(false);
    expect(shorten.next.subscriptions.get("u1")).toEqual({ tier: "high", status: "active", paidThroughDay: 400 });
    const extend = applyMemberWebhook(cfg, high,
      { id: "p6", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 430 }, true, 101);
    expect(extend.ok).toBe(true);
    expect(extend.next.subscriptions.get("u1")?.paidThroughDay).toBe(430);
  });
});

describe("member contract paid-through horizon gate (body38)", () => {
  it("one payment never mints a far-future paid-through day", () => {
    for (const day of [467, 99999, Number.MAX_SAFE_INTEGER]) {
      const r = applyMemberWebhook(cfg, empty,
        { id: `h${day}`, type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: day }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
    }
    // a full year period from today is the longest single purchase
    const year = applyMemberWebhook(cfg, empty,
      { id: "h-year", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 466 }, true, 100);
    expect(year.ok).toBe(true);
    expect(memberEntitlement(cfg, year.next, "u2", "data1", false, 466)).toBe(true);
  });
  it("stacked renewal extends at most one year beyond the day on record", () => {
    const cur = applyMemberWebhook(cfg, empty,
      { id: "h1", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const jump = applyMemberWebhook(cfg, cur,
      { id: "h2", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 767 }, true, 101);
    expect(jump.ok).toBe(false);
    expect(jump.next.subscriptions.get("u1")?.paidThroughDay).toBe(400);
    const stack = applyMemberWebhook(cfg, cur,
      { id: "h3", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 766 }, true, 101);
    expect(stack.ok).toBe(true);
    expect(stack.next.subscriptions.get("u1")?.paidThroughDay).toBe(766);
  });
});

describe("member contract paid-period preservation gate (body39)", () => {
  it("cancel keeps the paid-through period plus grace, never reclaims early", () => {
    const c = applyMemberWebhook(cfg, paid, { id: "c39", type: "cancel", userId: "u1" }, true, 110).next;
    expect(c.subscriptions.get("u1")).toEqual({
      tier: "entry", status: "grace", graceUntilDay: 137, paidThroughDay: 130,
    });
    expect(memberEntitlement(cfg, c, "u1", "data1", false, 130)).toBe(true);
    expect(memberEntitlement(cfg, c, "u1", "data1", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, c, "u1", "data1", false, 138)).toBe(false);
  });
  it("payment failure before expiry keeps paid period; refund still reclaims after grace from refund day", () => {
    const f = applyMemberWebhook(cfg, paid, { id: "f39", type: "payment_failed", userId: "u1" }, true, 110).next;
    expect(f.subscriptions.get("u1")?.graceUntilDay).toBe(137);
    expect(memberEntitlement(cfg, f, "u1", "data1", false, 130)).toBe(true);
    const r = applyMemberWebhook(cfg, paid, { id: "r39", type: "refund", userId: "u1" }, true, 110).next;
    expect(r.subscriptions.get("u1")?.graceUntilDay).toBe(117);
    expect(memberEntitlement(cfg, r, "u1", "data1", false, 118)).toBe(false);
    // failure after the paid period already ended: grace from today only
    const late = applyMemberWebhook(cfg, paid, { id: "f40", type: "payment_failed", userId: "u1" }, true, 200).next;
    expect(late.subscriptions.get("u1")?.graceUntilDay).toBe(207);
  });
});

describe("member contract paid-tier downgrade gate (body40)", () => {
  it("a cheaper payment never downgrades a tier already paid ahead", () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "d1", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const down = applyMemberWebhook(cfg, high,
      { id: "d2", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 430 }, true, 101);
    expect(down.ok).toBe(false);
    expect(down.next.subscriptions.get("u1")).toEqual({ tier: "high", status: "active", paidThroughDay: 400 });
    expect(memberEntitlement(cfg, down.next, "u1", "api", false, 200)).toBe(true);
  });
  it("upgrade mid-period and downgrade after expiry still work", () => {
    const up = applyMemberWebhook(cfg, paid,
      { id: "d3", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 160 }, true, 110);
    expect(up.ok).toBe(true);
    expect(memberEntitlement(cfg, up.next, "u1", "api", false, 110)).toBe(true);
    const high = applyMemberWebhook(cfg, empty,
      { id: "d4", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 130 }, true, 100).next;
    const downLate = applyMemberWebhook(cfg, high,
      { id: "d5", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 200 }, true, 150);
    expect(downLate.ok).toBe(true);
    expect(downLate.next.subscriptions.get("u1")?.tier).toBe("entry");
  });
});

describe("member contract grace downgrade gate (body41)", () => {
  it("narrower payment during grace never downgrades a tier paid ahead", () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "g1", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const grace = applyMemberWebhook(cfg, high,
      { id: "g2", type: "cancel", userId: "u1" }, true, 110).next;
    expect(grace.subscriptions.get("u1")?.status).toBe("grace");
    const down = applyMemberWebhook(cfg, grace,
      { id: "g3", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 430 }, true, 111);
    expect(down.ok).toBe(false);
    expect(down.next.subscriptions.get("u1")?.tier).toBe("high");
    expect(memberEntitlement(cfg, down.next, "u1", "api", false, 200)).toBe(true);
  });
  it("upgrade during grace and downgrade after paid period still work", () => {
    const entry = applyMemberWebhook(cfg, empty,
      { id: "g4", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 400 }, true, 100).next;
    const grace = applyMemberWebhook(cfg, entry,
      { id: "g5", type: "cancel", userId: "u1" }, true, 110).next;
    const up = applyMemberWebhook(cfg, grace,
      { id: "g6", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 430 }, true, 111);
    expect(up.ok).toBe(true);
    expect(up.next.subscriptions.get("u1")?.tier).toBe("high");
    const downLate = applyMemberWebhook(cfg, up.next,
      { id: "g7", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 500 }, true, 431);
    expect(downLate.ok).toBe(true);
    expect(downLate.next.subscriptions.get("u1")?.tier).toBe("entry");
  });
});

describe("member contract webhook reclaim match gate (body42)", () => {
  it("mismatched tier or amount reclaim event never reclaims a paid tier", () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "m1", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    for (const ev of [
      { id: "m2", type: "refund" as const, userId: "u1", tier: "entry", amountCents: 1500 },
      { id: "m3", type: "cancel" as const, userId: "u1", tier: "entry" },
      { id: "m4", type: "payment_failed" as const, userId: "u1", tier: "high", amountCents: 999999 },
      { id: "m5", type: "refund" as const, userId: "u1", amountCents: -1 },
    ]) {
      const r = applyMemberWebhook(cfg, high, ev, true, 110);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.get("u1")?.status).toBe("active");
      expect(memberEntitlement(cfg, r.next, "u1", "api", false, 200)).toBe(true);
    }
  });
  it("matching refund and bare cancel still enter grace", () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "m6", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const refund = applyMemberWebhook(cfg, high,
      { id: "m7", type: "refund", userId: "u1", tier: "high", amountCents: 7000 }, true, 110);
    expect(refund.ok).toBe(true);
    expect(refund.next.subscriptions.get("u1")?.status).toBe("grace");
    const cancel = applyMemberWebhook(cfg, high,
      { id: "m8", type: "cancel", userId: "u1" }, true, 110);
    expect(cancel.ok).toBe(true);
    expect(cancel.next.subscriptions.get("u1")?.status).toBe("grace");
  });
});

describe("member contract grace horizon gate (body43)", () => {
  it("polluted far-future grace day never entitles forever", () => {
    for (const graceUntilDay of [99999, Number.MAX_SAFE_INTEGER]) {
      const bad: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
        { tier: "high", status: "grace" as const, graceUntilDay, paidThroughDay: 130 }]]) };
      expect(memberEntitlement(cfg, bad, "u1", "api", false, 200)).toBe(false);
    }
    const noPaid: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      { tier: "high", status: "grace" as const, graceUntilDay: 99999 }]]) };
    expect(memberEntitlement(cfg, noPaid, "u1", "api", false, 200)).toBe(false);
  });
  it("legit grace through paid period plus grace still entitles, then reclaims", () => {
    const grace: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      { tier: "high", status: "grace" as const, graceUntilDay: 137, paidThroughDay: 130 }]]) };
    expect(memberEntitlement(cfg, grace, "u1", "api", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, grace, "u1", "api", false, 138)).toBe(false);
  });
});

describe("member contract refund-after-cancel gate (body44)", () => {
  it("refund during cancel grace shortens grace to refund day, money back never keeps paid period", () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "r44a", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const grace = applyMemberWebhook(cfg, high,
      { id: "r44b", type: "cancel", userId: "u1" }, true, 110).next;
    expect(grace.subscriptions.get("u1")?.graceUntilDay).toBe(407);
    const refund = applyMemberWebhook(cfg, grace,
      { id: "r44c", type: "refund", userId: "u1", tier: "high", amountCents: 7000 }, true, 111);
    expect(refund.ok).toBe(true);
    expect(refund.next.subscriptions.get("u1")?.graceUntilDay).toBe(118);
    expect(memberEntitlement(cfg, refund.next, "u1", "api", false, 118)).toBe(true);
    expect(memberEntitlement(cfg, refund.next, "u1", "api", false, 200)).toBe(false);
  });
  it("mismatched refund during grace refused, cancel after refund never extends", () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "r44d", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const grace = applyMemberWebhook(cfg, high,
      { id: "r44e", type: "cancel", userId: "u1" }, true, 110).next;
    const bad = applyMemberWebhook(cfg, grace,
      { id: "r44f", type: "refund", userId: "u1", tier: "entry", amountCents: 1500 }, true, 111);
    expect(bad.ok).toBe(false);
    expect(bad.next.subscriptions.get("u1")?.graceUntilDay).toBe(407);
    const refund = applyMemberWebhook(cfg, grace,
      { id: "r44g", type: "refund", userId: "u1", tier: "high", amountCents: 7000 }, true, 111).next;
    const cancel = applyMemberWebhook(cfg, refund,
      { id: "r44h", type: "cancel", userId: "u1" }, true, 112);
    expect(cancel.next.subscriptions.get("u1")?.graceUntilDay).toBe(118);
  });
});

describe("member contract rejoin-after-refund gate (body45)", () => {
  const refunded = () => {
    const high = applyMemberWebhook(cfg, empty,
      { id: "r45a", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 400 }, true, 100).next;
    const grace = applyMemberWebhook(cfg, high,
      { id: "r45b", type: "cancel", userId: "u1" }, true, 110).next;
    return applyMemberWebhook(cfg, grace,
      { id: "r45c", type: "refund", userId: "u1", tier: "high", amountCents: 7000 }, true, 111).next;
  };
  it("refunded member may rejoin at a lower tier for a shorter period, money already back", () => {
    const rejoin = applyMemberWebhook(cfg, refunded(),
      { id: "r45d", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 142 }, true, 112);
    expect(rejoin.ok).toBe(true);
    expect(rejoin.next.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active", paidThroughDay: 142 });
    expect(memberEntitlement(cfg, rejoin.next, "u1", "data1", false, 130)).toBe(true);
    expect(memberEntitlement(cfg, rejoin.next, "u1", "api", false, 130)).toBe(false);
  });
  it("rejoin after refund cannot jump beyond one year from today using the refunded paid-through day", () => {
    const jump = applyMemberWebhook(cfg, refunded(),
      { id: "r45e", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 500 }, true, 112);
    expect(jump.ok).toBe(false);
    expect(jump.next.subscriptions.get("u1")?.status).toBe("grace");
    expect(jump.next.subscriptions.get("u1")?.graceUntilDay).toBe(118);
  });
});

describe("member contract renewal-after-refund gate (body46)", () => {
  it("refunded grace cannot off-session renew: money back, no new order consent", () => {
    const grace = applyMemberWebhook(cfg, paid,
      { id: "r46a", type: "refund", userId: "u1", tier: "entry", amountCents: 1500 }, true, 110).next;
    expect(grace.subscriptions.get("u1")).toEqual(
      { tier: "entry", status: "grace", graceUntilDay: 117, paidThroughDay: 130 });
    expect(createMemberRenewal(open, grace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k46" }, 110))
      .toEqual({ ok: false, reason: "no_active_subscription" });
  });
  it("cancel/failure grace still renews (retry), active still renews", () => {
    const grace = applyMemberWebhook(cfg, paid,
      { id: "r46b", type: "payment_failed", userId: "u1" }, true, 110).next;
    const r = createMemberRenewal(open, grace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k46b" }, 110);
    expect(r.ok).toBe(true);
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k46c" }, 110).ok).toBe(true);
  });
});

describe("member contract renewal polluted-row gate (body47)", () => {
  const ledgerOf = (sub: unknown): MemberLedger => ({
    seenEventIds: new Set(),
    subscriptions: new Map([["u1", sub as never]]),
  });
  it("legacy active/grace rows without entitlement days cannot mandate-renew", () => {
    for (const sub of [
      { tier: "entry", status: "active" },
      { tier: "entry", status: "grace", paidThroughDay: 130 },
      { tier: "entry", status: "grace", graceUntilDay: 137 },
      { tier: "entry", status: "grace", graceUntilDay: 99999, paidThroughDay: 130 },
    ]) {
      expect(createMemberRenewal(open, ledgerOf(sub),
        { userId: "u1", mandateToken: "tok", idempotencyKey: "k47" }, 110))
        .toEqual({ ok: false, reason: "no_active_subscription" });
    }
  });
  it("well-formed active and cancel-grace rows still renew", () => {
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k47b" }, 110).ok).toBe(true);
    const grace = applyMemberWebhook(cfg, paid,
      { id: "r47c", type: "cancel", userId: "u1" }, true, 110).next;
    expect(createMemberRenewal(open, grace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k47c" }, 110).ok).toBe(true);
  });
});

describe("member contract grace config horizon gate (body48)", () => {
  it("polluted grace day beyond configured grace never entitles for a year", () => {
    for (const graceUntilDay of [138, 200, 466]) {
      const bad: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
        { tier: "high", status: "grace" as const, graceUntilDay, paidThroughDay: 130 }]]) };
      expect(memberEntitlement(cfg, bad, "u1", "api", false, 100)).toBe(false);
    }
    const bare: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      { tier: "high", status: "grace" as const, graceUntilDay: 466 }]]) };
    expect(memberEntitlement(cfg, bare, "u1", "api", false, 100)).toBe(false);
  });
  it("legit cancel grace and late-failure grace still entitle until grace day", () => {
    const grace = applyMemberWebhook(cfg, paid,
      { id: "r48a", type: "cancel", userId: "u1" }, true, 110).next;
    expect(memberEntitlement(cfg, grace, "u1", "data1", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, grace, "u1", "data1", false, 138)).toBe(false);
    const late = applyMemberWebhook(cfg, paid,
      { id: "r48b", type: "payment_failed", userId: "u1" }, true, 200).next;
    expect(memberEntitlement(cfg, late, "u1", "data1", false, 207)).toBe(true);
    expect(memberEntitlement(cfg, late, "u1", "data1", false, 208)).toBe(false);
  });
});

describe("member contract bare grace entitlement gate (body49)", () => {
  it("grace row without paid-through basis never entitles, even within configured grace", () => {
    for (const graceUntilDay of [100, 107]) {
      const bare: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
        { tier: "high", status: "grace" as const, graceUntilDay }]]) };
      expect(memberEntitlement(cfg, bare, "u1", "api", false, 100)).toBe(false);
    }
  });
  it("well-formed grace with paid-through basis still entitles until grace day", () => {
    const grace = applyMemberWebhook(cfg, paid,
      { id: "r49a", type: "cancel", userId: "u1" }, true, 110).next;
    expect(memberEntitlement(cfg, grace, "u1", "data1", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, grace, "u1", "data1", false, 138)).toBe(false);
  });
});

describe("member contract refund polluted/expired active gate (body50)", () => {
  const ledgerOf = (sub: unknown): MemberLedger => ({
    seenEventIds: new Set(),
    subscriptions: new Map([["u1", sub as never]]),
  });
  it("bare or long-expired active row cannot refund-mint grace", () => {
    for (const [sub, today] of [
      [{ tier: "entry", status: "active" }, 100],
      [{ tier: "entry", status: "active", paidThroughDay: 130 }, 138],
      [{ tier: "entry", status: "active", paidThroughDay: 130 }, 500],
    ] as const) {
      expect(applyMemberRefund(cfg, ledgerOf(sub),
        { userId: "u1", eventId: "r50", amountCents: 1500 }, today))
        .toEqual({ ok: false, reason: "no_active_subscription" });
    }
  });
  it("well-formed active within paid period plus grace still refunds", () => {
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r50b", amountCents: 1500 }, 110))
      .toEqual({ ok: true, status: "grace", graceUntilDay: 117, deleteData: false, userId: "u1", eventId: "r50b", tier: "entry", amountCents: 1500, currency: "USD" });
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r50c", amountCents: 1500 }, 137).ok).toBe(true);
  });
});

describe("member contract webhook reclaim polluted/expired active gate (body51)", () => {
  const ledgerOf = (sub: unknown): MemberLedger => ({
    seenEventIds: new Set(),
    subscriptions: new Map([["u1", sub as never]]),
  });
  it("bare or long-expired active row cannot refund-webhook into fresh grace", () => {
    for (const type of ["refund"] as const) {
      for (const [sub, today] of [
        [{ tier: "high", status: "active" }, 100],
        [{ tier: "high", status: "active", paidThroughDay: 130 }, 138],
        [{ tier: "high", status: "active", paidThroughDay: 130 }, 500],
      ] as const) {
        const r = applyMemberWebhook(cfg, ledgerOf(sub),
          { id: `r51-${type}-${today}`, type, userId: "u1" }, true, today);
        expect(r.ok).toBe(false);
        expect(r.reason).toBe("no_active_subscription");
        expect(r.next.subscriptions.get("u1")?.status).toBe("active");
        expect(memberEntitlement(cfg, r.next, "u1", "api", false, today)).toBe(false);
      }
    }
  });
  it("well-formed active still cancel/refund webhook into grace", () => {
    const cancel = applyMemberWebhook(cfg, paid,
      { id: "r51b", type: "cancel", userId: "u1" }, true, 110);
    expect(cancel.ok).toBe(true);
    expect(cancel.next.subscriptions.get("u1")?.graceUntilDay).toBe(137);
    expect(memberEntitlement(cfg, cancel.next, "u1", "data1", false, 137)).toBe(true);
    const refund = applyMemberWebhook(cfg, paid,
      { id: "r51c", type: "refund", userId: "u1" }, true, 110);
    expect(refund.ok).toBe(true);
    expect(refund.next.subscriptions.get("u1")?.graceUntilDay).toBe(117);
    const lateFailure = applyMemberWebhook(cfg, paid,
      { id: "r51d", type: "payment_failed", userId: "u1" }, true, 200);
    expect(lateFailure.ok).toBe(true);
    expect(memberEntitlement(cfg, lateFailure.next, "u1", "data1", false, 207)).toBe(true);
  });
});

describe("member contract ended-row rejoin gate (body52)", () => {
  const ended: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([[ "u1",
    { tier: "high", status: "ended" as const, paidThroughDay: 400 } ]]) };
  it("ended row stale paid-through day never blocks shorter lower-tier rejoin", () => {
    const r = applyMemberWebhook(cfg, ended,
      { id: "r52a", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 142 }, true, 112);
    expect(r.ok).toBe(true);
    expect(r.next.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active", paidThroughDay: 142 });
    expect(memberEntitlement(cfg, r.next, "u1", "data1", false, 130)).toBe(true);
    expect(memberEntitlement(cfg, r.next, "u1", "api", false, 130)).toBe(false);
  });
  it("rejoin after ended cannot jump beyond one year from today using the stale paid-through day", () => {
    const jump = applyMemberWebhook(cfg, ended,
      { id: "r52b", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 500 }, true, 112);
    expect(jump.ok).toBe(false);
    expect(jump.next.subscriptions.get("u1")?.status).toBe("ended");
    const year = applyMemberWebhook(cfg, ended,
      { id: "r52c", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 478 }, true, 112);
    expect(year.ok).toBe(true);
  });
});

describe("member contract refund webhook polluted grace gate (body53)", () => {
  const ledgerOf = (sub: unknown): MemberLedger => ({
    seenEventIds: new Set(),
    subscriptions: new Map([["u1", sub as never]]),
  });
  it("polluted or expired grace row cannot refund-webhook into fresh grace", () => {
    for (const [sub, today] of [
      [{ tier: "high", status: "grace", paidThroughDay: 130 }, 110],
      [{ tier: "high", status: "grace", graceUntilDay: 117 }, 110],
      [{ tier: "high", status: "grace", paidThroughDay: 130, graceUntilDay: 500 }, 110],
      [{ tier: "high", status: "grace", paidThroughDay: 130, graceUntilDay: 137 }, 200],
    ] as const) {
      const r = applyMemberWebhook(cfg, ledgerOf(sub),
        { id: `r53-${today}-${JSON.stringify(sub).length}`, type: "refund", userId: "u1" }, true, today);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("no_active_subscription");
      expect(r.next.subscriptions.get("u1")).toEqual(sub);
      expect(memberEntitlement(cfg, r.next, "u1", "api", false, today)).toBe(false);
    }
  });
  it("well-formed cancel and late-failure grace still refund-webhook", () => {
    const cancelGrace = applyMemberWebhook(cfg, paid,
      { id: "r53b", type: "cancel", userId: "u1" }, true, 110).next;
    const refund = applyMemberWebhook(cfg, cancelGrace,
      { id: "r53c", type: "refund", userId: "u1" }, true, 111);
    expect(refund.ok).toBe(true);
    expect(refund.next.subscriptions.get("u1")?.graceUntilDay).toBe(118);
    expect(memberEntitlement(cfg, refund.next, "u1", "data1", false, 118)).toBe(true);
    const lateGrace = applyMemberWebhook(cfg, paid,
      { id: "r53d", type: "payment_failed", userId: "u1" }, true, 200).next;
    const lateRefund = applyMemberWebhook(cfg, lateGrace,
      { id: "r53e", type: "refund", userId: "u1" }, true, 201);
    expect(lateRefund.ok).toBe(true);
    expect(lateRefund.next.subscriptions.get("u1")?.graceUntilDay).toBe(207);
    expect(memberEntitlement(cfg, lateRefund.next, "u1", "data1", false, 207)).toBe(true);
  });
});

describe("member contract polluted grace rejoin gate (body54)", () => {
  const ledgerOf = (sub: unknown): MemberLedger => ({
    seenEventIds: new Set(),
    subscriptions: new Map([["u1", sub as never]]),
  });
  it("polluted grace row stale paid-through day never blocks shorter lower-tier rejoin", () => {
    for (const sub of [
      { tier: "high", status: "grace", paidThroughDay: 400, graceUntilDay: 500 },
      { tier: "high", status: "grace", paidThroughDay: 400 },
    ]) {
      expect(memberEntitlement(cfg, ledgerOf(sub), "u1", "api", false, 112)).toBe(false);
      const r = applyMemberWebhook(cfg, ledgerOf(sub),
        { id: `r54a-${JSON.stringify(sub).length}`, type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 142 }, true, 112);
      expect(r.ok).toBe(true);
      expect(r.next.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active", paidThroughDay: 142 });
    }
  });
  it("rejoin over polluted grace cannot jump beyond one year from today, legit grace still protects paid period", () => {
    const polluted = ledgerOf({ tier: "high", status: "grace", paidThroughDay: 400, graceUntilDay: 500 });
    const jump = applyMemberWebhook(cfg, polluted,
      { id: "r54b", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 700 }, true, 112);
    expect(jump.ok).toBe(false);
    expect(jump.next.subscriptions.get("u1")?.status).toBe("grace");
    const year = applyMemberWebhook(cfg, polluted,
      { id: "r54c", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 478 }, true, 112);
    expect(year.ok).toBe(true);
    const cancelGrace = applyMemberWebhook(cfg, paid,
      { id: "r54d", type: "cancel", userId: "u1" }, true, 110).next;
    const shorten = applyMemberWebhook(cfg, cancelGrace,
      { id: "r54e", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 120 }, true, 112);
    expect(shorten.ok).toBe(false);
  });
});

describe("member contract renewal grace config horizon gate (body55)", () => {
  const ledgerOf = (sub: unknown): MemberLedger => ({
    seenEventIds: new Set(),
    subscriptions: new Map([["u1", sub as never]]),
  });
  it("polluted grace beyond configured horizon cannot mandate-renew", () => {
    for (const graceUntilDay of [138, 200, 466]) {
      const bad = ledgerOf({ tier: "high", status: "grace", graceUntilDay, paidThroughDay: 130 });
      expect(memberEntitlement(cfg, bad, "u1", "api", false, 100)).toBe(false);
      expect(createMemberRenewal(open, bad,
        { userId: "u1", mandateToken: "tok", idempotencyKey: "k55" }, 100))
        .toEqual({ ok: false, reason: "no_active_subscription" });
    }
  });
  it("cancel grace, late-failure grace and active still renew; bad clock refused", () => {
    const cancelGrace = applyMemberWebhook(cfg, paid,
      { id: "r55a", type: "cancel", userId: "u1" }, true, 110).next;
    expect(createMemberRenewal(open, cancelGrace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k55b" }, 110).ok).toBe(true);
    const lateGrace = applyMemberWebhook(cfg, paid,
      { id: "r55b", type: "payment_failed", userId: "u1" }, true, 200).next;
    expect(lateGrace.subscriptions.get("u1")?.graceUntilDay).toBe(207);
    expect(createMemberRenewal(open, lateGrace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k55c" }, 200).ok).toBe(true);
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k55d" }, 110).ok).toBe(true);
    for (const todayDay of [NaN, -1, 110.5]) {
      expect(createMemberRenewal(open, paid,
        { userId: "u1", mandateToken: "tok", idempotencyKey: "k55e" }, todayDay).ok).toBe(false);
    }
  });
});

describe("member contract renewal expiry floor gate (body56)", () => {
  it("active past paid period plus configured grace cannot mandate-renew", () => {
    // paid entry through day 130, graceDays 7: last entitled /
    // refundable / renewable day is 137, same window as the
    // entitlement and refund faces.
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 138)).toBe(false);
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k56a" }, 137).ok).toBe(true);
    for (const todayDay of [138, 500]) {
      expect(createMemberRenewal(open, paid,
        { userId: "u1", mandateToken: "tok", idempotencyKey: "k56b" }, todayDay))
        .toEqual({ ok: false, reason: "no_active_subscription" });
    }
  });
  it("expired grace cannot mandate-renew, last grace day still can", () => {
    const cancelGrace = applyMemberWebhook(cfg, paid,
      { id: "r56a", type: "cancel", userId: "u1" }, true, 110).next;
    expect(cancelGrace.subscriptions.get("u1")?.graceUntilDay).toBe(137);
    expect(createMemberRenewal(open, cancelGrace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k56c" }, 137).ok).toBe(true);
    for (const todayDay of [138, 500]) {
      expect(createMemberRenewal(open, cancelGrace,
        { userId: "u1", mandateToken: "tok", idempotencyKey: "k56d" }, todayDay))
        .toEqual({ ok: false, reason: "no_active_subscription" });
    }
    const lateGrace = applyMemberWebhook(cfg, paid,
      { id: "r56b", type: "payment_failed", userId: "u1" }, true, 200).next;
    expect(createMemberRenewal(open, lateGrace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k56e" }, 207).ok).toBe(true);
    expect(createMemberRenewal(open, lateGrace,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k56f" }, 208))
      .toEqual({ ok: false, reason: "no_active_subscription" });
  });
});

describe("member contract cancel grace base gate (body57)", () => {
  it("cancel after paid period never extends grace past paid-through plus configured grace", () => {
    // paid entry through 130, graceDays 7: cancel preserves the
    // paid period (grace to 137), it is not a late-failure retry
    // trigger and must not mint grace from the cancel day.
    const at135 = applyMemberWebhook(cfg, paid,
      { id: "c57a", type: "cancel", userId: "u1" }, true, 135).next;
    expect(at135.subscriptions.get("u1")).toEqual({
      tier: "entry", status: "grace", graceUntilDay: 137, paidThroughDay: 130,
    });
    expect(memberEntitlement(cfg, at135, "u1", "data1", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, at135, "u1", "data1", false, 138)).toBe(false);
    for (const todayDay of [138, 500]) {
      // body85: past paid-through plus grace the row is expired
      // and cancel reclaims nothing — refuse, state untouched,
      // instead of minting a grace row already in the past.
      const late = applyMemberWebhook(cfg, paid,
        { id: `c57b${todayDay}`, type: "cancel", userId: "u1" }, true, todayDay);
      expect(late.ok).toBe(false);
      expect(late.reason).toBe("no_active_subscription");
      expect(late.next.subscriptions.get("u1")).toEqual(paid.subscriptions.get("u1"));
      expect(memberEntitlement(cfg, late.next, "u1", "data1", false, todayDay)).toBe(false);
    }
  });
  it("cancel before expiry and late payment failure keep their settled grace", () => {
    const early = applyMemberWebhook(cfg, paid,
      { id: "c57c", type: "cancel", userId: "u1" }, true, 110).next;
    expect(early.subscriptions.get("u1")?.graceUntilDay).toBe(137);
    expect(memberEntitlement(cfg, early, "u1", "data1", false, 137)).toBe(true);
    // body39/48 overdue organ: failure after paid period ended
    // still mints grace from the failure day.
    const lateFail = applyMemberWebhook(cfg, paid,
      { id: "c57d", type: "payment_failed", userId: "u1" }, true, 200).next;
    expect(lateFail.subscriptions.get("u1")?.graceUntilDay).toBe(207);
    expect(memberEntitlement(cfg, lateFail, "u1", "data1", false, 207)).toBe(true);
  });
});

describe("member contract cancel-on-grace gate (body58)", () => {
  it("cancel during late-failure grace reclaims switches at paid-through plus configured grace", () => {
    // paid entry through 130, graceDays 7: failure at 200 mints
    // overdue grace to 207 (body39/48), but a cancel at 201 only
    // preserves the paid period (grace to 137) — the retry window
    // must not keep switches open after the user cancelled.
    const lateFail = applyMemberWebhook(cfg, paid,
      { id: "c58a", type: "payment_failed", userId: "u1" }, true, 200).next;
    expect(lateFail.subscriptions.get("u1")?.graceUntilDay).toBe(207);
    expect(memberEntitlement(cfg, lateFail, "u1", "data1", false, 201)).toBe(true);
    const cancelled = applyMemberWebhook(cfg, lateFail,
      { id: "c58b", type: "cancel", userId: "u1" }, true, 201);
    expect(cancelled.ok).toBe(true);
    expect(cancelled.next.subscriptions.get("u1")).toEqual({
      tier: "entry", status: "grace", graceUntilDay: 137, paidThroughDay: 130,
    });
    expect(memberEntitlement(cfg, cancelled.next, "u1", "data1", false, 201)).toBe(false);
    expect(memberEntitlement(cfg, cancelled.next, "u1", "data1", false, 207)).toBe(false);
  });
  it("cancel never extends refund or cancel grace already on record", () => {
    const cancelGrace = applyMemberWebhook(cfg, paid,
      { id: "c58c", type: "cancel", userId: "u1" }, true, 110).next;
    const recancel = applyMemberWebhook(cfg, cancelGrace,
      { id: "c58d", type: "cancel", userId: "u1" }, true, 111).next;
    expect(recancel.subscriptions.get("u1")?.graceUntilDay).toBe(137);
    expect(memberEntitlement(cfg, recancel, "u1", "data1", false, 137)).toBe(true);
    const refundGrace = applyMemberWebhook(cfg, paid,
      { id: "c58e", type: "refund", userId: "u1" }, true, 110).next;
    expect(refundGrace.subscriptions.get("u1")?.graceUntilDay).toBe(117);
    const cancelAfterRefund = applyMemberWebhook(cfg, refundGrace,
      { id: "c58f", type: "cancel", userId: "u1" }, true, 111).next;
    expect(cancelAfterRefund.subscriptions.get("u1")?.graceUntilDay).toBe(117);
    expect(memberEntitlement(cfg, cancelAfterRefund, "u1", "data1", false, 117)).toBe(true);
    expect(memberEntitlement(cfg, cancelAfterRefund, "u1", "data1", false, 118)).toBe(false);
  });
});

describe("member contract grace-window downgrade gate (body59)", () => {
  const ledgerOf = (sub: MemberLedger["subscriptions"] extends ReadonlyMap<string, infer V> ? V : never): MemberLedger =>
    ({ seenEventIds: new Set(), subscriptions: new Map([["u1", sub]]) });
  it("narrower payment inside the grace window never downgrades early", () => {
    // Paid through 130, cancel grace to 137: entitlement runs to
    // the grace day, so a cheaper payment at 135 must not
    // reclaim the high-tier switches two days early.
    for (const [i, sub] of [
      { tier: "high", status: "grace" as const, graceUntilDay: 137, paidThroughDay: 130 },
    ].entries()) {
      const before = ledgerOf(sub);
      expect(memberEntitlement(cfg, before, "u1", "api", false, 135)).toBe(true);
      const down = applyMemberWebhook(cfg, before,
        { id: `w59a${i}`, type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 165 }, true, 135);
      expect(down.ok).toBe(false);
      expect(down.next.subscriptions.get("u1")).toEqual(sub);
      expect(memberEntitlement(cfg, down.next, "u1", "api", false, 137)).toBe(true);
    }
  });
  it("downgrade after the grace window and upgrade inside it still work", () => {
    const grace = ledgerOf({ tier: "high", status: "grace", graceUntilDay: 137, paidThroughDay: 130 });
    const downLate = applyMemberWebhook(cfg, grace,
      { id: "w59b", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 168 }, true, 138);
    expect(downLate.ok).toBe(true);
    expect(downLate.next.subscriptions.get("u1")?.tier).toBe("entry");
    const entryGrace = ledgerOf({ tier: "entry", status: "grace", graceUntilDay: 137, paidThroughDay: 130 });
    const up = applyMemberWebhook(cfg, entryGrace,
      { id: "w59c", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 165 }, true, 135);
    expect(up.ok).toBe(true);
    expect(up.next.subscriptions.get("u1")?.tier).toBe("high");
  });
});

describe("member contract unknown-tier dead record gate (body60)", () => {
  const ledgerOf = (sub: MemberLedger["subscriptions"] extends ReadonlyMap<string, infer V> ? V : never): MemberLedger =>
    ({ seenEventIds: new Set(), subscriptions: new Map([["u1", sub]]) });
  it("unknown-tier row stale paid-through day never blocks shorter rejoin", () => {
    for (const [i, sub] of [
      { tier: "ghost", status: "active" as const, paidThroughDay: 400 },
      { tier: "ghost", status: "grace" as const, graceUntilDay: 407, paidThroughDay: 400 },
    ].entries()) {
      const before = ledgerOf(sub);
      // The row entitles nothing and cannot renew or refund.
      expect(memberEntitlement(cfg, before, "u1", "data1", false, 110)).toBe(false);
      expect(createMemberRenewal(open, before, { userId: "u1", mandateToken: "tok", idempotencyKey: "k60" }, 110).ok).toBe(false);
      const r = applyMemberWebhook(cfg, before,
        { id: `w60a${i}`, type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 142 }, true, 110);
      expect(r.ok).toBe(true);
      expect(r.next.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active", paidThroughDay: 142 });
    }
  });
  it("rejoin after unknown-tier row cannot jump beyond one year from today using the stale paid-through day", () => {
    const ghost = ledgerOf({ tier: "ghost", status: "active", paidThroughDay: 400 });
    const jump = applyMemberWebhook(cfg, ghost,
      { id: "w60b", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 700 }, true, 110);
    expect(jump.ok).toBe(false);
    expect(jump.next.subscriptions.get("u1")?.tier).toBe("ghost");
    const year = applyMemberWebhook(cfg, ghost,
      { id: "w60c", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 476 }, true, 110);
    expect(year.ok).toBe(true);
    expect(year.next.subscriptions.get("u1")?.paidThroughDay).toBe(476);
  });
});

describe("member contract invisible identity variant gate (body61)", () => {
  it("zero-width/format variant event id cannot bypass dedup, variant user creates no shadow sub", () => {
    for (const badId of ["e1\u200b", "e1\ufeff", "e1\u00ad", "e1\u2060"]) {
      const dup = applyMemberWebhook(cfg, paid, { id: badId, type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 200 }, true, 101);
      expect(dup.ok).toBe(false);
      expect(dup.next.subscriptions.get("u1")?.tier).toBe("entry");
    }
    const shadow = applyMemberWebhook(cfg, empty, { id: "s61", type: "payment_succeeded", userId: "u1\u200b", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
    expect(shadow.ok).toBe(false);
    expect(shadow.next.subscriptions.size).toBe(0);
    expect(memberEntitlement(cfg, paid, "u1\u200b", "data1", false, 100)).toBe(false);
  });
  it("invisible variant ids and mandate refused on order/renew/refund, exact ids still work", () => {
    expect(createMemberOrder(open, { userId: "u1\u200b", tier: "entry", period: "month", idempotencyKey: "k" }).ok).toBe(false);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k\ufeff" }).ok).toBe(false);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok\u200b", idempotencyKey: "k61" }, 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r61\u200b", amountCents: 1500 }, 110).ok).toBe(false);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k61" }).ok).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k61" }, 110).ok).toBe(true);
  });
});

describe("member contract malformed config gate (body62)", () => {
  it("null/non-object/no-catalog config fails closed on webhook reclaim, never throws or mints grace", () => {
    for (const bad of [null, undefined, "cfg", [], {}, { catalog: "x" }]) {
      const r = applyMemberWebhook(bad as never, paid,
        { id: "w62", type: "cancel", userId: "u1" }, true, 110);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active", paidThroughDay: 130 });
    }
    const ok = applyMemberWebhook(cfg, paid, { id: "w62ok", type: "cancel", userId: "u1" }, true, 110);
    expect(ok.ok).toBe(true);
    expect(ok.next.subscriptions.get("u1")?.status).toBe("grace");
  });
  it("malformed config fails closed on renew and refund, exact config still works", () => {
    for (const bad of [null, undefined, "cfg", [], {}, { catalog: "x" }]) {
      expect(createMemberRenewal(bad as never, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k62" }, 110).ok).toBe(false);
      expect(applyMemberRefund(bad as never, paid, { userId: "u1", eventId: "r62", amountCents: 1500 }, 110).ok).toBe(false);
    }
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k62" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r62ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});
describe("member contract currency gate (body63)", () => {
  it("payment webhook naming a foreign currency never activates the USD tier", () => {
    for (const currency of ["EUR", "JPY", "usd", "US", 840]) {
      const r = applyMemberWebhook(cfg, empty,
        { id: "c63", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, currency, paidThroughDay: 130 } as never, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
    }
    const ok = applyMemberWebhook(cfg, empty,
      { id: "c63ok", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, currency: "USD", paidThroughDay: 130 }, true, 100);
    expect(ok.ok).toBe(true);
    expect(ok.next.subscriptions.get("u1")?.tier).toBe("entry");
  });
  it("reclaim and refund naming a foreign currency never reclaim or refund", () => {
    const r = applyMemberWebhook(cfg, paid,
      { id: "c63r", type: "refund", userId: "u1", amountCents: 1500, currency: "EUR" } as never, true, 110);
    expect(r.ok).toBe(false);
    expect(r.next.subscriptions.get("u1")).toEqual({ tier: "entry", status: "active", paidThroughDay: 130 });
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "c63f", amountCents: 1500, currency: "EUR" } as never, 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "c63fok", amountCents: 1500, currency: "USD" } as never, 110).ok).toBe(true);
  });
});

describe("member contract hard-off/never-sold tier gate (body64)", () => {
  it("tier carrying a hardOff or neverSold switch cannot be ordered or activated", () => {
    for (const bad of [
      { ...open, hardOff: ["data1"] },
      { ...open, neverSold: ["data1"] },
    ]) {
      expect(createMemberOrder(bad, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k64" }).ok).toBe(false);
      const r = applyMemberWebhook(bad, empty,
        { id: "w64", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
      expect(memberEntitlement(bad, paid, "u1", "data1", false, 100)).toBe(false);
    }
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k64ok" }).ok).toBe(true);
  });
  it("malformed hardOff/neverSold lists fail closed on order/webhook/renew/refund", () => {
    for (const bad of [
      { ...open, hardOff: "call" },
      { ...open, neverSold: [42] },
      { ...open, hardOff: ["Call"] },
    ]) {
      expect(createMemberOrder(bad as never, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k64" }).ok).toBe(false);
      expect(applyMemberWebhook(bad as never, empty,
        { id: "w64b", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100).ok).toBe(false);
      expect(createMemberRenewal(bad as never, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k64" }, 110).ok).toBe(false);
      expect(applyMemberRefund(bad as never, paid, { userId: "u1", eventId: "r64", amountCents: 1500 }, 110).ok).toBe(false);
    }
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k64ok" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r64ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract zero-price tier gate (body65)", () => {
  it("zero-price paid tier cannot be ordered, activated, renewed, refunded or entitled", () => {
    const zero = { ...open, catalog: [
      { tier: "free", priceCents: 0, currency: "USD", switches: ["basic"] },
      { tier: "entry", priceCents: 0, currency: "USD", switches: ["basic", "data1"] },
    ] };
    expect(createMemberOrder(zero, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k65" }).ok).toBe(false);
    const r = applyMemberWebhook(zero, empty,
      { id: "w65", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 0, paidThroughDay: 130 }, true, 100);
    expect(r.ok).toBe(false);
    expect(r.next.subscriptions.size).toBe(0);
    expect(memberEntitlement(zero, paid, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(zero, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k65" }, 110).ok).toBe(false);
    expect(applyMemberRefund(zero, paid, { userId: "u1", eventId: "r65", amountCents: 1 }, 110).ok).toBe(false);
  });
  it("priced free tier is malformed, genuine free tier still activates basic", () => {
    const pricedFree = { ...open, catalog: [
      { tier: "free", priceCents: 1500, currency: "USD", switches: ["basic"] },
      { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] },
    ] };
    expect(createMemberOrder(pricedFree, { userId: "u1", tier: "free", period: "month", idempotencyKey: "k65f" }).ok).toBe(false);
    expect(applyMemberWebhook(pricedFree, empty,
      { id: "w65f", type: "payment_succeeded", userId: "u1", tier: "free", amountCents: 1500, paidThroughDay: 130 }, true, 100).ok).toBe(false);
    const ok = applyMemberWebhook(cfg, empty,
      { id: "w65ok", type: "payment_succeeded", userId: "u2", tier: "free", amountCents: 0, paidThroughDay: 130 }, true, 100);
    expect(ok.ok).toBe(true);
    expect(memberEntitlement(cfg, ok.next, "u2", "basic", false, 100)).toBe(true);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k65ok" }).ok).toBe(true);
  });
});

describe("member contract empty-switch tier gate (body66)", () => {
  it("empty-switch paid tier cannot be ordered, activated, renewed, refunded or entitled", () => {
    const emptyTier = { ...open, catalog: [
      { tier: "free", priceCents: 0, currency: "USD", switches: ["basic"] },
      { tier: "entry", priceCents: 1500, currency: "USD", switches: [] as string[] },
    ] };
    expect(createMemberOrder(emptyTier, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k66" }).ok).toBe(false);
    const r = applyMemberWebhook(emptyTier, empty,
      { id: "w66", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
    expect(r.ok).toBe(false);
    expect(r.next.subscriptions.size).toBe(0);
    expect(memberEntitlement(emptyTier, paid, "u1", "basic", false, 100)).toBe(false);
    expect(createMemberRenewal(emptyTier, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k66" }, 110).ok).toBe(false);
    expect(applyMemberRefund(emptyTier, paid, { userId: "u1", eventId: "r66", amountCents: 1500 }, 110).ok).toBe(false);
  });
  it("empty-switch free tier is malformed, genuine tiers still work", () => {
    const emptyFree = { ...open, catalog: [
      { tier: "free", priceCents: 0, currency: "USD", switches: [] as string[] },
      { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] },
    ] };
    expect(createMemberOrder(emptyFree, { userId: "u1", tier: "free", period: "month", idempotencyKey: "k66f" }).ok).toBe(false);
    expect(applyMemberWebhook(emptyFree, empty,
      { id: "w66f", type: "payment_succeeded", userId: "u1", tier: "free", amountCents: 0, paidThroughDay: 130 }, true, 100).ok).toBe(false);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k66ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
});

describe("member contract tier-name canonical gate (body67)", () => {
  it("case-variant tier cannot be ordered, activated, renewed, refunded or entitled", () => {
    const variant = { ...open, catalog: [
      { tier: "free", priceCents: 0, currency: "USD", switches: ["basic"] },
      { tier: "Entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] },
    ] };
    expect(createMemberOrder(variant, { userId: "u1", tier: "Entry", period: "month", idempotencyKey: "k67" }).ok).toBe(false);
    const r = applyMemberWebhook(variant, empty,
      { id: "w67", type: "payment_succeeded", userId: "u1", tier: "Entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
    expect(r.ok).toBe(false);
    expect(r.next.subscriptions.size).toBe(0);
    const shadow: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "Entry", status: "active" as const, paidThroughDay: 130 }]]) };
    expect(memberEntitlement(variant, shadow, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(variant, shadow, { userId: "u1", mandateToken: "tok", idempotencyKey: "k67" }, 110).ok).toBe(false);
    expect(applyMemberRefund(variant, shadow, { userId: "u1", eventId: "r67", amountCents: 1500 }, 110).ok).toBe(false);
  });
  it("priced Free variant is malformed, genuine tiers still work", () => {
    const pricedFree = { ...open, catalog: [
      { tier: "Free", priceCents: 1500, currency: "USD", switches: ["basic"] },
      { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] },
    ] };
    expect(createMemberOrder(pricedFree, { userId: "u1", tier: "Free", period: "month", idempotencyKey: "k67f" }).ok).toBe(false);
    expect(applyMemberWebhook(pricedFree, empty,
      { id: "w67f", type: "payment_succeeded", userId: "u1", tier: "Free", amountCents: 1500, paidThroughDay: 130 }, true, 100).ok).toBe(false);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k67ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
});

describe("member contract active-row grace-field gate (body68)", () => {
  const polluted: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "active" as const, paidThroughDay: 130, graceUntilDay: 90 }]]) };
  it("active row carrying a grace day never entitles, renews, refunds or reclaims", () => {
    expect(memberEntitlement(cfg, polluted, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, polluted, { userId: "u1", mandateToken: "tok", idempotencyKey: "k68" }, 100).ok).toBe(false);
    expect(applyMemberRefund(cfg, polluted, { userId: "u1", eventId: "r68", amountCents: 1500 }, 100).ok).toBe(false);
    for (const type of ["refund", "cancel", "payment_failed"] as const) {
      const r = applyMemberWebhook(cfg, polluted, { id: `w68-${type}`, type, userId: "u1" }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.get("u1")).toEqual(polluted.subscriptions.get("u1"));
    }
  });
  it("fresh payment rejoins over the polluted row, genuine active still works", () => {
    const r = applyMemberWebhook(cfg, polluted,
      { id: "w68ok", type: "payment_succeeded", userId: "u1", tier: "free", amountCents: 0, paidThroughDay: 110 }, true, 100);
    expect(r.ok).toBe(true);
    expect(r.next.subscriptions.get("u1")).toEqual({ tier: "free", status: "active", paidThroughDay: 110 });
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k68ok" }, 110).ok).toBe(true);
  });
});

describe("member contract cancel polluted-grace gate (body69)", () => {
  const ledgerOf = (sub: unknown): MemberLedger => ({
    seenEventIds: new Set(),
    subscriptions: new Map([["u1", sub as never]]),
  });
  it("cancel never repairs a polluted grace row into entitlement", () => {
    for (const sub of [
      { tier: "entry", status: "grace", paidThroughDay: 130 },
      { tier: "entry", status: "grace", paidThroughDay: 130, graceUntilDay: 500 },
    ]) {
      const bad = ledgerOf(sub);
      expect(memberEntitlement(cfg, bad, "u1", "data1", false, 100)).toBe(false);
      const r = applyMemberWebhook(cfg, bad,
        { id: `w69-${sub.graceUntilDay ?? "none"}`, type: "cancel", userId: "u1" }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.get("u1")).toEqual(sub);
      expect(memberEntitlement(cfg, r.next, "u1", "data1", false, 100)).toBe(false);
    }
  });
  it("cancel still caps well-formed grace, genuine active still works", () => {
    const lateFail = applyMemberWebhook(cfg, paid,
      { id: "w69a", type: "payment_failed", userId: "u1" }, true, 200).next;
    const capped = applyMemberWebhook(cfg, lateFail,
      { id: "w69b", type: "cancel", userId: "u1" }, true, 201).next;
    expect(capped.subscriptions.get("u1")?.graceUntilDay).toBe(137);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
});

describe("member contract webhook period-binding gate (body70)", () => {
  it("a named month period cannot activate a year of entitlement", () => {
    const r = applyMemberWebhook(cfg, empty,
      { id: "w70a", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, period: "month", paidThroughDay: 466 }, true, 100);
    expect(r.ok).toBe(false);
    expect(r.next.subscriptions.size).toBe(0);
    const bad = applyMemberWebhook(cfg, empty,
      { id: "w70b", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, period: "weekly" as never, paidThroughDay: 130 }, true, 100);
    expect(bad.ok).toBe(false);
    expect(bad.next.subscriptions.size).toBe(0);
  });
  it("named period within its horizon and stacked month renewal still activate", () => {
    const month = applyMemberWebhook(cfg, empty,
      { id: "w70c", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, period: "month", paidThroughDay: 130 }, true, 100);
    expect(month.ok).toBe(true);
    const stacked = applyMemberWebhook(cfg, month.next,
      { id: "w70d", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, period: "month", paidThroughDay: 161 }, true, 110);
    expect(stacked.ok).toBe(true);
    const jump = applyMemberWebhook(cfg, month.next,
      { id: "w70e", type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, period: "month", paidThroughDay: 200 }, true, 110);
    expect(jump.ok).toBe(false);
    const year = applyMemberWebhook(cfg, empty,
      { id: "w70f", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, period: "year", paidThroughDay: 466 }, true, 100);
    expect(year.ok).toBe(true);
    expect(memberEntitlement(cfg, month.next, "u1", "data1", false, 130)).toBe(true);
  });
});

describe("member contract partial-refund gate (body71)", () => {
  it("partial refund webhook never reclaims switches, full refund still does", () => {
    const partial = applyMemberWebhook(cfg, paid,
      { id: "w71a", type: "refund", userId: "u1", tier: "entry", amountCents: 1, currency: "USD" }, true, 110);
    expect(partial.ok).toBe(false);
    expect(partial.reason).toBe("amount_mismatch");
    expect(partial.next.subscriptions.get("u1")).toEqual(
      { tier: "entry", status: "active", paidThroughDay: 130 });
    expect(memberEntitlement(cfg, partial.next, "u1", "data1", false, 130)).toBe(true);
    const full = applyMemberWebhook(cfg, paid,
      { id: "w71b", type: "refund", userId: "u1", tier: "entry", amountCents: 1500, currency: "USD" }, true, 110);
    expect(full.ok).toBe(true);
    expect(full.next.subscriptions.get("u1")?.status).toBe("grace");
    const bare = applyMemberWebhook(cfg, paid,
      { id: "w71c", type: "refund", userId: "u1" }, true, 110);
    expect(bare.ok).toBe(true);
    expect(bare.next.subscriptions.get("u1")?.status).toBe("grace");
  });
  it("partial refund face never mints grace, full refund still does", () => {
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r71a", amountCents: 1499 }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r71b", amountCents: 1500 }, 110))
      .toEqual({ ok: true, status: "grace", graceUntilDay: 117, deleteData: false, userId: "u1", eventId: "r71b", tier: "entry", amountCents: 1500, currency: "USD" });
  });
});

describe("member contract partial-amount reclaim gate (body72)", () => {
  it("cancel naming a partial amount never reclaims, full/bare cancel still does", () => {
    const partial = applyMemberWebhook(cfg, paid,
      { id: "w72a", type: "cancel", userId: "u1", tier: "entry", amountCents: 1, currency: "USD" }, true, 110);
    expect(partial.ok).toBe(false);
    expect(partial.reason).toBe("amount_mismatch");
    expect(partial.next.subscriptions.get("u1")).toEqual(
      { tier: "entry", status: "active", paidThroughDay: 130 });
    const full = applyMemberWebhook(cfg, paid,
      { id: "w72b", type: "cancel", userId: "u1", tier: "entry", amountCents: 1500, currency: "USD" }, true, 110);
    expect(full.ok).toBe(true);
    expect(full.next.subscriptions.get("u1")?.status).toBe("grace");
    const bare = applyMemberWebhook(cfg, paid,
      { id: "w72c", type: "cancel", userId: "u1" }, true, 110);
    expect(bare.ok).toBe(true);
    expect(bare.next.subscriptions.get("u1")?.status).toBe("grace");
  });
  it("payment_failed naming a partial amount never reclaims, full failure still does", () => {
    const partial = applyMemberWebhook(cfg, paid,
      { id: "w72d", type: "payment_failed", userId: "u1", tier: "entry", amountCents: 1499, currency: "USD" }, true, 110);
    expect(partial.ok).toBe(false);
    expect(partial.reason).toBe("amount_mismatch");
    expect(partial.next.subscriptions.get("u1")?.status).toBe("active");
    expect(memberEntitlement(cfg, partial.next, "u1", "data1", false, 130)).toBe(true);
    const full = applyMemberWebhook(cfg, paid,
      { id: "w72e", type: "payment_failed", userId: "u1", tier: "entry", amountCents: 1500, currency: "USD" }, true, 110);
    expect(full.ok).toBe(true);
    expect(full.next.subscriptions.get("u1")?.status).toBe("grace");
  });
});

describe("member contract free zero-amount reclaim gate (body73)", () => {
  const freePaid = applyMemberWebhook(cfg, empty,
    { id: "w73a", type: "payment_succeeded", userId: "u1", tier: "free", amountCents: 0, currency: "USD", paidThroughDay: 130 }, true, 100).next;
  it("cancel naming the free tier full price (0) reclaims into grace", () => {
    const r = applyMemberWebhook(cfg, freePaid,
      { id: "w73b", type: "cancel", userId: "u1", tier: "free", amountCents: 0, currency: "USD" }, true, 110);
    expect(r.ok).toBe(true);
    expect(r.next.subscriptions.get("u1")?.status).toBe("grace");
    expect(memberEntitlement(cfg, r.next, "u1", "basic", false, 137)).toBe(true);
    expect(memberEntitlement(cfg, r.next, "u1", "basic", false, 138)).toBe(false);
    const zeroPaid = applyMemberWebhook(cfg, paid,
      { id: "w73c", type: "cancel", userId: "u1", tier: "entry", amountCents: 0, currency: "USD" }, true, 110);
    expect(zeroPaid.ok).toBe(false);
    expect(zeroPaid.next.subscriptions.get("u1")?.status).toBe("active");
  });
  it("refund face at the free tier full price (0) mints grace, paid zero still refused", () => {
    expect(applyMemberRefund(cfg, freePaid,
      { userId: "u1", eventId: "r73a", amountCents: 0, currency: "USD" }, 110))
      .toEqual({ ok: true, status: "grace", graceUntilDay: 117, deleteData: false, userId: "u1", eventId: "r73a", tier: "free", amountCents: 0, currency: "USD" });
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r73b", amountCents: 0 }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 130)).toBe(true);
  });
});

describe("member contract reclaim period/paid-through naming gate (body74)", () => {
  it("cancel naming another period's paid-through day never reclaims, matching/bare still does", () => {
    const wrong = applyMemberWebhook(cfg, paid,
      { id: "w74a", type: "cancel", userId: "u1", tier: "entry", amountCents: 1500, currency: "USD", period: "month", paidThroughDay: 999 }, true, 110);
    expect(wrong.ok).toBe(false);
    expect(wrong.next.subscriptions.get("u1")).toEqual(
      { tier: "entry", status: "active", paidThroughDay: 130 });
    expect(memberEntitlement(cfg, wrong.next, "u1", "data1", false, 130)).toBe(true);
    const match = applyMemberWebhook(cfg, paid,
      { id: "w74b", type: "cancel", userId: "u1", tier: "entry", amountCents: 1500, currency: "USD", period: "month", paidThroughDay: 130 }, true, 110);
    expect(match.ok).toBe(true);
    expect(match.next.subscriptions.get("u1")?.status).toBe("grace");
    const bare = applyMemberWebhook(cfg, paid,
      { id: "w74c", type: "cancel", userId: "u1" }, true, 110);
    expect(bare.ok).toBe(true);
    expect(bare.next.subscriptions.get("u1")?.status).toBe("grace");
  });
  it("refund/failure naming an unknown period never reclaims, named valid period still does", () => {
    const badRefund = applyMemberWebhook(cfg, paid,
      { id: "w74d", type: "refund", userId: "u1", period: "weekly" as never, paidThroughDay: 130 }, true, 110);
    expect(badRefund.ok).toBe(false);
    expect(badRefund.next.subscriptions.get("u1")?.status).toBe("active");
    const badFail = applyMemberWebhook(cfg, paid,
      { id: "w74e", type: "payment_failed", userId: "u1", paidThroughDay: 131 }, true, 110);
    expect(badFail.ok).toBe(false);
    expect(badFail.next.subscriptions.get("u1")?.status).toBe("active");
    const good = applyMemberWebhook(cfg, paid,
      { id: "w74f", type: "refund", userId: "u1", period: "month", paidThroughDay: 130 }, true, 110);
    expect(good.ok).toBe(true);
    expect(good.next.subscriptions.get("u1")?.status).toBe("grace");
  });
});

describe("member contract refund-face naming gate (body75)", () => {
  it("refund naming another tier/paid-through day never reclaims, matching/bare still does", () => {
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r75a", amountCents: 1500, tier: "high", paidThroughDay: 130 }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r75b", amountCents: 1500, tier: "entry", paidThroughDay: 999 }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 130)).toBe(true);
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r75c", amountCents: 1500, tier: "entry", period: "month", paidThroughDay: 130 }, 110))
      .toEqual({ ok: true, status: "grace", graceUntilDay: 117, deleteData: false, userId: "u1", eventId: "r75c", tier: "entry", amountCents: 1500, currency: "USD", period: "month", paidThroughDay: 130 });
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r75d", amountCents: 1500 }, 110).ok).toBe(true);
  });
  it("refund naming an unknown period never reclaims", () => {
    expect(applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r75e", amountCents: 1500, period: "weekly" } as never, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 130)).toBe(true);
  });
});

describe("member contract renewal naming gate (body76)", () => {
  it("renewal naming another tier/amount/day never charges, matching/bare still does", () => {
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k76a", tier: "high", amountCents: 7000, currency: "USD", period: "month", paidThroughDay: 130 }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k76b", tier: "entry", amountCents: 1500, paidThroughDay: 999 }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    const good = createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k76c", tier: "entry", amountCents: 1500, currency: "USD", period: "month", paidThroughDay: 130 }, 110);
    expect(good.ok && good.amountCents).toBe(1500);
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k76d" }, 110).ok).toBe(true);
  });
  it("renewal naming unknown period or wrong currency never charges", () => {
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k76e", period: "weekly" } as never, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
    expect(createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k76f", currency: "EUR" }, 110))
      .toEqual({ ok: false, reason: "amount_mismatch" });
  });
});

describe("member contract order-face naming gate (body77)", () => {
  it("order naming another amount/currency never mints intent, matching/bare still does", () => {
    expect(createMemberOrder(open,
      { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k77a", amountCents: 1, currency: "USD" }))
      .toEqual({ ok: false, reason: "amount_mismatch", granted: false });
    expect(createMemberOrder(open,
      { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k77b", amountCents: 1500, currency: "EUR" }))
      .toEqual({ ok: false, reason: "amount_mismatch", granted: false });
    const good = createMemberOrder(open,
      { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k77c", amountCents: 1500, currency: "USD" });
    expect(good.ok && good.amountCents).toBe(1500);
    expect(createMemberOrder(open,
      { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k77d" }).ok).toBe(true);
  });
  it("order naming a partial/negative amount for free tier never mints, zero still does", () => {
    expect(createMemberOrder(open,
      { userId: "u1", tier: "free", period: "month", idempotencyKey: "k77e", amountCents: 1500 }))
      .toEqual({ ok: false, reason: "amount_mismatch", granted: false });
    expect(createMemberOrder(open,
      { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k77f", amountCents: -1500 }))
      .toEqual({ ok: false, reason: "amount_mismatch", granted: false });
    const free = createMemberOrder(open,
      { userId: "u1", tier: "free", period: "month", idempotencyKey: "k77g", amountCents: 0, currency: "USD" });
    expect(free.ok && free.amountCents).toBe(0);
  });
});

describe("member contract unpriced-tier entitlement gate (body78)", () => {
  const unpriced: MemberContractConfig = {
    ...cfg,
    catalog: [
      { tier: "free", priceCents: 0, currency: "USD", switches: ["basic"] },
      { tier: "entry", priceCents: null, currency: "USD", switches: ["basic", "data1"] },
    ],
  };
  it("unpriced tier row never entitles, priced and free still do", () => {
    const active: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "active" as const, paidThroughDay: 130 }]]) };
    expect(memberEntitlement(unpriced, active, "u1", "data1", false, 100)).toBe(false);
    const grace: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "grace" as const, paidThroughDay: 130, graceUntilDay: 107 }]]) };
    expect(memberEntitlement(unpriced, grace, "u1", "data1", false, 100)).toBe(false);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    const freeRow: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u2", { tier: "free", status: "active" as const, paidThroughDay: 130 }]]) };
    expect(memberEntitlement(unpriced, freeRow, "u2", "basic", false, 100)).toBe(true);
  });
  it("admin superset still grants non-reserved, reserved stays closed", () => {
    expect(memberEntitlement(unpriced, empty, "boss", "data1", true, 100)).toBe(true);
    expect(memberEntitlement(unpriced, empty, "boss", "call", true, 100)).toBe(false);
  });
});

describe("member contract unpriced-tier dead record gate (body79)", () => {
  const unpriced: MemberContractConfig = {
    ...open,
    catalog: [
      { tier: "free", priceCents: 0, currency: "USD", switches: ["basic"] },
      { tier: "entry", priceCents: null, currency: "USD", switches: ["basic", "data1"] },
      { tier: "high", priceCents: 7000, currency: "USD", switches: ["basic", "data1", "api"] },
    ],
  };
  const ledgerOf = (sub: MemberLedger["subscriptions"] extends ReadonlyMap<string, infer V> ? V : never): MemberLedger =>
    ({ seenEventIds: new Set(), subscriptions: new Map([["u1", sub]]) });
  it("unpriced-tier row stale paid-through day never blocks shorter rejoin", () => {
    for (const [i, sub] of [
      { tier: "entry", status: "active" as const, paidThroughDay: 400 },
      { tier: "entry", status: "grace" as const, graceUntilDay: 407, paidThroughDay: 400 },
    ].entries()) {
      const before = ledgerOf(sub);
      // The row entitles nothing (body78) and cannot renew or refund.
      expect(memberEntitlement(unpriced, before, "u1", "data1", false, 110)).toBe(false);
      expect(createMemberRenewal(unpriced, before, { userId: "u1", mandateToken: "tok", idempotencyKey: "k79" }, 110).ok).toBe(false);
      const r = applyMemberWebhook(unpriced, before,
        { id: `w79a${i}`, type: "payment_succeeded", userId: "u1", tier: "free", amountCents: 0, paidThroughDay: 142 }, true, 110);
      expect(r.ok).toBe(true);
      expect(r.next.subscriptions.get("u1")).toEqual({ tier: "free", status: "active", paidThroughDay: 142 });
    }
  });
  it("rejoin after unpriced-tier row cannot jump beyond one year from today using the stale day", () => {
    const dead = ledgerOf({ tier: "entry", status: "active", paidThroughDay: 400 });
    const jump = applyMemberWebhook(unpriced, dead,
      { id: "w79b", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 700 }, true, 110);
    expect(jump.ok).toBe(false);
    expect(jump.next.subscriptions.get("u1")?.tier).toBe("entry");
    const year = applyMemberWebhook(unpriced, dead,
      { id: "w79c", type: "payment_succeeded", userId: "u1", tier: "high", amountCents: 7000, paidThroughDay: 476 }, true, 110);
    expect(year.ok).toBe(true);
    expect(year.next.subscriptions.get("u1")?.paidThroughDay).toBe(476);
  });
});

describe("member contract renewal period carry gate (body80)", () => {
  it("renewal naming a period carries it (and the record day) into the mandate intent", () => {
    const r = createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k80a", tier: "entry", amountCents: 1500, currency: "USD", period: "year", paidThroughDay: 130 }, 110);
    expect(r.ok).toBe(true);
    // The payment organ must know which period it charged for:
    // dropping the named period leaves the follow-up webhook
    // bare, where the horizon widens to a full year (body70),
    // so a month renewal could activate a year of switches.
    expect(r.ok && r.period).toBe("year");
    expect(r.ok && r.paidThroughDay).toBe(130);
    expect(r.ok && r.amountCents).toBe(1500);
  });
  it("bare renewal carries no period, month naming carries month only", () => {
    const bare = createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k80b" }, 110);
    expect(bare.ok).toBe(true);
    expect(bare.ok && bare.period).toBeUndefined();
    expect(bare.ok && bare.paidThroughDay).toBeUndefined();
    const month = createMemberRenewal(open, paid,
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k80c", period: "month" }, 110);
    expect(month.ok && month.period).toBe("month");
    expect(month.ok && month.paidThroughDay).toBeUndefined();
  });
});

describe("member contract refund carry gate (body81)", () => {
  it("refund success carries amount/currency/identity and named period into the result", () => {
    const r = applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r81a", amountCents: 1500, currency: "USD", tier: "entry", period: "month", paidThroughDay: 130 }, 110);
    expect(r.ok).toBe(true);
    // The payment organ executes and ledgers the refund from
    // this result: dropping amount/currency/event id (body75
    // naming validated, then discarded) leaves it refunding
    // and recording blind, the same dropped-field failure as
    // the renewal period in body80.
    expect(r.ok && r.amountCents).toBe(1500);
    expect(r.ok && r.currency).toBe("USD");
    expect(r.ok && r.userId).toBe("u1");
    expect(r.ok && r.eventId).toBe("r81a");
    expect(r.ok && r.tier).toBe("entry");
    expect(r.ok && r.period).toBe("month");
    expect(r.ok && r.paidThroughDay).toBe(130);
    expect(r.ok && r.graceUntilDay).toBe(117);
    expect(r.ok && r.deleteData).toBe(false);
  });
  it("bare refund still carries catalogue amount/currency, no named period", () => {
    const r = applyMemberRefund(cfg, paid,
      { userId: "u1", eventId: "r81b", amountCents: 1500 }, 110);
    expect(r.ok).toBe(true);
    expect(r.ok && r.amountCents).toBe(1500);
    expect(r.ok && r.currency).toBe("USD");
    expect(r.ok && r.tier).toBe("entry");
    expect(r.ok && r.period).toBeUndefined();
    expect(r.ok && r.paidThroughDay).toBeUndefined();
  });
});

describe("member contract webhook outcome carry gate (body82)", () => {
  it("webhook success outcome carries event identity and named fields into the ledger result", () => {
    const r = applyMemberWebhook(cfg, empty,
      { id: "e82a", type: "payment_succeeded", userId: "u82", tier: "entry", amountCents: 1500, currency: "USD", period: "month", paidThroughDay: 130 }, true, 100);
    expect(r.ok).toBe(true);
    expect(r.eventId).toBe("e82a");
    expect(r.eventType).toBe("payment_succeeded");
    expect(r.userId).toBe("u82");
    expect(r.tier).toBe("entry");
    expect(r.amountCents).toBe(1500);
    expect(r.currency).toBe("USD");
    expect(r.period).toBe("month");
    expect(r.paidThroughDay).toBe(130);
  });
  it("bare reclaim and ledger-first refusal carry identity, untrusted events carry none", () => {
    const bare = applyMemberWebhook(cfg, paid,
      { id: "e82b", type: "cancel", userId: "u1" }, true, 110);
    expect(bare.ok).toBe(true);
    expect(bare.eventId).toBe("e82b");
    expect(bare.eventType).toBe("cancel");
    expect(bare.userId).toBe("u1");
    expect(bare.tier).toBeUndefined();
    expect(bare.amountCents).toBeUndefined();
    const refused = applyMemberWebhook(cfg, empty,
      { id: "e82c", type: "payment_succeeded", userId: "u82", tier: "entry", amountCents: 1, currency: "USD", period: "month", paidThroughDay: 130 }, true, 100);
    expect(refused.ok).toBe(false);
    expect(refused.ledgerFirst).toBe(true);
    expect(refused.eventId).toBe("e82c");
    expect(refused.amountCents).toBe(1);
    const untrusted = applyMemberWebhook(cfg, empty,
      { id: "e82d", type: "payment_succeeded", userId: "u82", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, false, 100);
    expect(untrusted.ok).toBe(false);
    expect(untrusted.eventId).toBeUndefined();
  });
});

describe("member contract reclaim no-subscription gate (body83)", () => {
  it("reclaim webhook for a missing subscription never reports success", () => {
    for (const type of ["refund", "cancel", "payment_failed"] as const) {
      const r = applyMemberWebhook(cfg, empty,
        { id: `e83${type}`, type, userId: "u83", tier: "high", amountCents: 7000, currency: "USD", period: "year", paidThroughDay: 400 }, true, 110);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("no_active_subscription");
      expect(r.ledgerFirst).toBe(true);
      expect(r.eventId).toBe(`e83${type}`);
      expect(r.next.subscriptions.size).toBe(0);
    }
  });
  it("reclaim webhook for an ended row never reports success, live reclaim still does", () => {
    const ended: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      { tier: "entry", status: "ended" as const, paidThroughDay: 130 }]]) };
    const r = applyMemberWebhook(cfg, ended,
      { id: "e83ended", type: "refund", userId: "u1", tier: "high", amountCents: 7000, currency: "USD" }, true, 110);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("no_active_subscription");
    expect(r.next.subscriptions.get("u1")?.status).toBe("ended");
    const live = applyMemberWebhook(cfg, paid,
      { id: "e83live", type: "cancel", userId: "u1" }, true, 110);
    expect(live.ok).toBe(true);
    expect(live.next.subscriptions.get("u1")?.status).toBe("grace");
  });
});

describe("member contract reclaim dead-row gate (body84)", () => {
  it("reclaim webhook on bare/unknown-tier/polluted-grace rows never reports success", () => {
    const rows: MemberLedger[] = [
      { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "active" as const }]]) },
      { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "nope", status: "active" as const, paidThroughDay: 130 }]]) },
      { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "grace" as const, graceUntilDay: 107 }]]) },
      { seenEventIds: new Set(), subscriptions: new Map([["u1", { tier: "entry", status: "grace" as const, paidThroughDay: 130, graceUntilDay: 999 }]]) },
    ];
    rows.forEach((ledger, i) => {
      for (const type of ["refund", "cancel", "payment_failed"] as const) {
        const r = applyMemberWebhook(cfg, ledger, { id: `e84-${i}-${type}`, type, userId: "u1" }, true, 110);
        expect(r.ok).toBe(false);
        expect(r.reason).toBe("no_active_subscription");
        expect(r.ledgerFirst).toBe(true);
        expect(r.next.subscriptions.get("u1")).toEqual(ledger.subscriptions.get("u1"));
      }
    });
    const unpriced: MemberContractConfig = { ...cfg, catalog: cfg.catalog.map((e) => e.tier === "entry" ? { ...e, priceCents: null } : e) };
    const r = applyMemberWebhook(unpriced, paid, { id: "e84-unpriced", type: "cancel", userId: "u1" }, true, 110);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("no_active_subscription");
  });
  it("well-formed live reclaim still works", () => {
    const cancel = applyMemberWebhook(cfg, paid, { id: "e84live", type: "cancel", userId: "u1" }, true, 110);
    expect(cancel.ok).toBe(true);
    expect(cancel.next.subscriptions.get("u1")?.status).toBe("grace");
    const refund = applyMemberWebhook(cfg, cancel.next, { id: "e84live2", type: "refund", userId: "u1" }, true, 111);
    expect(refund.ok).toBe(true);
  });
});
describe("member contract reclaim expired-row gate (body85)", () => {
  it("cancel/failure on expired rows never reports success, live/late-failure still does", () => {
    // active paid through 130, grace cap 137; at 200 entitlement/renew/refund all refuse
    const c = applyMemberWebhook(cfg, paid, { id: "e85a", type: "cancel", userId: "u1" }, true, 200);
    expect(c.ok).toBe(false); expect(c.reason).toBe("no_active_subscription");
    expect(c.ledgerFirst).toBe(true);
    expect(c.next.subscriptions.get("u1")).toEqual(paid.subscriptions.get("u1"));
    const grace: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      { tier: "entry", status: "grace" as const, paidThroughDay: 130, graceUntilDay: 137 }]]) };
    for (const type of ["cancel", "payment_failed"] as const) {
      const r = applyMemberWebhook(cfg, grace, { id: `e85-${type}`, type, userId: "u1" }, true, 200);
      expect(r.ok).toBe(false); expect(r.reason).toBe("no_active_subscription");
      expect(r.next.subscriptions.get("u1")).toEqual(grace.subscriptions.get("u1"));
    }
    // last entitled day still cancels; late failure on active stays legit retry trigger
    expect(applyMemberWebhook(cfg, paid, { id: "e85b", type: "cancel", userId: "u1" }, true, 137).ok).toBe(true);
    expect(applyMemberWebhook(cfg, grace, { id: "e85c", type: "payment_failed", userId: "u1" }, true, 137).ok).toBe(true);
    expect(applyMemberWebhook(cfg, paid, { id: "e85d", type: "payment_failed", userId: "u1" }, true, 200).ok).toBe(true);
  });
});
describe("member contract webhook carry type gate (body86)", () => {
  it("unknown/malformed event type never travels in the ledger outcome, known type still does", () => {
    for (const type of ["chargeback", "Payment_Succeeded", "", 123, null, undefined]) {
      const r = applyMemberWebhook(cfg, paid,
        { id: `e86-${String(type)}`, type, userId: "u1" } as never, true, 110);
      expect(r.ok).toBe(false); expect(r.reason).toBe("unknown_event");
      expect(r.eventType).toBeUndefined();
      expect(r.eventId).toBe(`e86-${String(type)}`); expect(r.userId).toBe("u1");
      expect(r.next.subscriptions.get("u1")).toEqual(paid.subscriptions.get("u1"));
    }
    // duplicate replay naming a malformed type carries no type either
    const dup = applyMemberWebhook(cfg, paid,
      { id: "e1", type: "chargeback", userId: "u1" } as never, true, 110);
    expect(dup.dedup).toBe(true); expect(dup.eventType).toBeUndefined();
    // known types still carry, success and refusal alike
    const ok = applyMemberWebhook(cfg, paid, { id: "e86ok", type: "cancel", userId: "u1" }, true, 110);
    expect(ok.ok).toBe(true); expect(ok.eventType).toBe("cancel");
    const refused = applyMemberWebhook(cfg, empty, { id: "e86no", type: "refund", userId: "u9" }, true, 110);
    expect(refused.ok).toBe(false); expect(refused.eventType).toBe("refund");
  });
});
describe("member contract webhook carry tier/amount gate (body87)", () => {
  it("non-canonical tier and negative amount never travel in the ledger outcome, canonical naming still does", () => {
    for (const tier of ["Entry", "HIGH", "high tier", "high-tier", "9high", ""]) {
      const r = applyMemberWebhook(cfg, empty,
        { id: `e87t-${tier}`, type: "payment_succeeded", userId: "u87", tier, amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.tier).toBeUndefined();
      expect(r.eventId).toBe(`e87t-${tier}`); expect(r.userId).toBe("u87");
      expect(r.next.subscriptions.size).toBe(0);
    }
    for (const amountCents of [-1500, -1]) {
      const r = applyMemberWebhook(cfg, paid,
        { id: `e87a${amountCents}`, type: "refund", userId: "u1", tier: "entry", amountCents, currency: "USD" }, true, 110);
      expect(r.ok).toBe(false); expect(r.reason).toBe("amount_mismatch");
      expect(r.amountCents).toBeUndefined();
      expect(r.tier).toBe("entry");
      expect(r.next.subscriptions.get("u1")).toEqual(paid.subscriptions.get("u1"));
    }
    // duplicate replay naming a shadow tier / negative amount carries neither
    const dup = applyMemberWebhook(cfg, paid,
      { id: "e1", type: "payment_succeeded", userId: "u1", tier: "Entry", amountCents: -1500 }, true, 110);
    expect(dup.dedup).toBe(true);
    expect(dup.tier).toBeUndefined(); expect(dup.amountCents).toBeUndefined();
    // canonical unknown tier and non-negative amounts still travel for reconciliation
    const unknown = applyMemberWebhook(cfg, empty,
      { id: "e87u", type: "payment_succeeded", userId: "u87", tier: "nope", amountCents: 1, paidThroughDay: 130 }, true, 100);
    expect(unknown.ok).toBe(false); expect(unknown.reason).toBe("unknown_tier");
    expect(unknown.tier).toBe("nope"); expect(unknown.amountCents).toBe(1);
    const ok = applyMemberWebhook(cfg, empty,
      { id: "e87ok", type: "payment_succeeded", userId: "u87", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
    expect(ok.ok).toBe(true); expect(ok.tier).toBe("entry"); expect(ok.amountCents).toBe(1500);
  });
});

describe("member contract whole-catalogue malformed gate (body88)", () => {
  it("a malformed sibling row fails every face closed, unpriced sibling still only blocks itself", () => {
    const genuine = { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] };
    const siblings = [
      { tier: "high", priceCents: -7000, currency: "USD", switches: ["basic", "api"] },
      { tier: "high", priceCents: 7000, currency: "usd", switches: ["basic", "api"] },
      { tier: "high", priceCents: 7000, currency: "USD", switches: [] as string[] },
      { tier: "high", priceCents: 7000, currency: "USD", switches: ["basic", "call"] },
      { tier: "High", priceCents: 7000, currency: "USD", switches: ["basic", "api"] },
      { tier: "free", priceCents: 1500, currency: "USD", switches: ["basic"] },
    ];
    for (const [i, sibling] of siblings.entries()) {
      const bad = { ...open, catalog: [genuine, sibling] };
      expect(createMemberOrder(bad, { userId: "u1", tier: "entry", period: "month", idempotencyKey: `k88-${i}` }).ok).toBe(false);
      const r = applyMemberWebhook(bad, empty,
        { id: `w88-${i}`, type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
      expect(memberEntitlement(bad, paid, "u1", "data1", false, 100)).toBe(false);
      expect(createMemberRenewal(bad, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: `k88r-${i}` }, 110).ok).toBe(false);
      expect(applyMemberRefund(bad, paid, { userId: "u1", eventId: `r88-${i}`, amountCents: 1500 }, 110).ok).toBe(false);
    }
    // duplicate sibling tier: ambiguous price anywhere is malformed config
    const dup = { ...open, catalog: [genuine,
      { tier: "high", priceCents: 7000, currency: "USD", switches: ["basic", "api"] },
      { tier: "high", priceCents: 7100, currency: "USD", switches: ["basic", "api"] }] };
    expect(createMemberOrder(dup, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k88dup" }).ok).toBe(false);
    expect(memberEntitlement(dup, paid, "u1", "data1", false, 100)).toBe(false);
    // an unpriced sibling is well-formed config (body78/79): it blocks
    // only itself, genuine tiers still order, activate and entitle
    const unpriced = { ...open, catalog: [genuine,
      { tier: "high", priceCents: null, currency: "USD", switches: ["basic", "api"] }] };
    expect(createMemberOrder(unpriced, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k88ok" }).ok).toBe(true);
    expect(createMemberOrder(unpriced, { userId: "u1", tier: "high", period: "month", idempotencyKey: "k88no" }).ok).toBe(false);
    expect(memberEntitlement(unpriced, paid, "u1", "data1", false, 100)).toBe(true);
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k88g" }).ok).toBe(true);
  });
});

describe("member contract tier superset gate (body89)", () => {
  it("a pricier tier missing a cheaper tier switch fails every face, superset and unpriced still work", () => {
    const genuine = { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] };
    const bads = [
      // pricier high drops data1: paying more loses a switch
      { ...open, catalog: [genuine, { tier: "high", priceCents: 7000, currency: "USD", switches: ["basic", "api"] }] },
      // paid tier drops a free switch
      { ...open, catalog: [{ tier: "free", priceCents: 0, currency: "USD", switches: ["basic", "data1"] }, { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic"] }] },
      // cheaper sibling wider than the genuine tier itself
      { ...open, catalog: [{ tier: "mini", priceCents: 500, currency: "USD", switches: ["basic", "data1", "api"] }, genuine] },
    ];
    for (const [i, bad] of bads.entries()) {
      expect(createMemberOrder(bad, { userId: "u1", tier: "entry", period: "month", idempotencyKey: `k89-${i}` }).ok).toBe(false);
      const r = applyMemberWebhook(bad, empty,
        { id: `w89-${i}`, type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
      expect(memberEntitlement(bad, paid, "u1", "data1", false, 100)).toBe(false);
      expect(createMemberRenewal(bad, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: `k89r-${i}` }, 110).ok).toBe(false);
      expect(applyMemberRefund(bad, paid, { userId: "u1", eventId: `r89-${i}`, amountCents: 1500 }, 110).ok).toBe(false);
    }
    // unpriced pricier-looking sibling stays well-formed (body78/88): blocks only itself
    const unpriced = { ...open, catalog: [genuine,
      { tier: "high", priceCents: null, currency: "USD", switches: ["basic", "api"] }] };
    expect(createMemberOrder(unpriced, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k89ok" }).ok).toBe(true);
    expect(memberEntitlement(unpriced, paid, "u1", "data1", false, 100)).toBe(true);
    // genuine superset catalogue still works on every face
    expect(createMemberOrder(open, { userId: "u1", tier: "high", period: "month", idempotencyKey: "k89g" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
});

describe("member contract single-currency catalogue gate (body90)", () => {
  it("a priced sibling in another currency fails every face, unpriced foreign sibling still only blocks itself", () => {
    const genuine = { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] };
    const bads = [
      // pricier-looking foreign tier drops data1: body89 superset
      // chain only compares same-currency rows, so relabelling the
      // currency evaded the ladder gate whole
      { ...open, catalog: [genuine, { tier: "high", priceCents: 7000, currency: "EUR", switches: ["basic", "api"] }] },
      // even a switch-superset foreign row makes one catalogue
      // carry two currencies: the ladder cannot be judged whole
      { ...open, catalog: [genuine, { tier: "high", priceCents: 7000, currency: "EUR", switches: ["basic", "data1", "api"] }] },
      // cheaper foreign sibling wider than the genuine tier
      { ...open, catalog: [{ tier: "mini", priceCents: 500, currency: "EUR", switches: ["basic", "data1", "api"] }, genuine] },
    ];
    for (const [i, bad] of bads.entries()) {
      expect(createMemberOrder(bad, { userId: "u1", tier: "entry", period: "month", idempotencyKey: `k90-${i}` }).ok).toBe(false);
      const r = applyMemberWebhook(bad, empty,
        { id: `w90-${i}`, type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
      expect(memberEntitlement(bad, paid, "u1", "data1", false, 100)).toBe(false);
      expect(createMemberRenewal(bad, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: `k90r-${i}` }, 110).ok).toBe(false);
      expect(applyMemberRefund(bad, paid, { userId: "u1", eventId: `r90-${i}`, amountCents: 1500 }, 110).ok).toBe(false);
    }
    // unpriced foreign sibling stays well-formed (body78/88/89):
    // no price, no currency ladder to judge; blocks only itself
    const unpriced = { ...open, catalog: [genuine,
      { tier: "high", priceCents: null, currency: "EUR", switches: ["basic", "api"] }] };
    expect(createMemberOrder(unpriced, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k90ok" }).ok).toBe(true);
    expect(createMemberOrder(unpriced, { userId: "u1", tier: "high", period: "month", idempotencyKey: "k90no" }).ok).toBe(false);
    expect(memberEntitlement(unpriced, paid, "u1", "data1", false, 100)).toBe(true);
    // genuine single-currency superset catalogue still works
    expect(createMemberOrder(open, { userId: "u1", tier: "high", period: "month", idempotencyKey: "k90g" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
});

describe("member contract dominated tier gate (body91)", () => {
  it("a dominated priced tier fails every face, genuine ladder and unpriced still work", () => {
    const genuine = { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] };
    const bads = [
      // pricier high carries exactly entry's switches: pay more, gain nothing
      { ...open, catalog: [genuine, { tier: "high", priceCents: 7000, currency: "USD", switches: ["basic", "data1"] }] },
      // same price, one bundle strictly wider: the narrower tier is dominated
      { ...open, catalog: [genuine, { tier: "plus", priceCents: 1500, currency: "USD", switches: ["basic", "data1", "api"] }] },
      // identical price and switches under another tier name: ambiguous bundle
      { ...open, catalog: [genuine, { tier: "plus", priceCents: 1500, currency: "USD", switches: ["data1", "basic"] }] },
    ];
    for (const [i, bad] of bads.entries()) {
      expect(createMemberOrder(bad, { userId: "u1", tier: "entry", period: "month", idempotencyKey: `k91-${i}` }).ok).toBe(false);
      const r = applyMemberWebhook(bad, empty,
        { id: `w91-${i}`, type: "payment_succeeded", userId: "u1", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(r.ok).toBe(false);
      expect(r.next.subscriptions.size).toBe(0);
      expect(memberEntitlement(bad, paid, "u1", "data1", false, 100)).toBe(false);
      expect(createMemberRenewal(bad, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: `k91r-${i}` }, 110).ok).toBe(false);
      expect(applyMemberRefund(bad, paid, { userId: "u1", eventId: `r91-${i}`, amountCents: 1500 }, 110).ok).toBe(false);
    }
    // unpriced sibling stays well-formed (body78/88/89/90): blocks only itself
    const unpriced = { ...open, catalog: [genuine,
      { tier: "high", priceCents: null, currency: "USD", switches: ["basic", "data1"] }] };
    expect(createMemberOrder(unpriced, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k91ok" }).ok).toBe(true);
    expect(memberEntitlement(unpriced, paid, "u1", "data1", false, 100)).toBe(true);
    // genuine strict ladder still works
    expect(createMemberOrder(open, { userId: "u1", tier: "high", period: "month", idempotencyKey: "k91g" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
  });
});

describe("member contract array-carried shape gate (body92)", () => {
  it("array-carried config/request/event/ledger/catalog row fails every face, plain objects still work", () => {
    const asArray = <T extends object>(o: T): T => Object.assign([], o) as T;
    const badCfg = asArray(open);
    expect(createMemberOrder(badCfg, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k92a" }).ok).toBe(false);
    expect(memberEntitlement(badCfg, paid, "u1", "data1", false, 100)).toBe(false);
    expect(memberEntitlement(badCfg, paid, "u1", "data1", true, 100)).toBe(false);
    const badRow = { ...open, catalog: [asArray({ tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] })] };
    expect(createMemberOrder(badRow, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k92b" }).ok).toBe(false);
    expect(memberEntitlement(badRow, paid, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberOrder(open, asArray({ userId: "u1", tier: "entry", period: "month", idempotencyKey: "k92c" })).ok).toBe(false);
    const badEvent = asArray({ id: "w92", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 });
    const wr = applyMemberWebhook(cfg, empty, badEvent, true, 100);
    expect(wr.ok).toBe(false);
    expect(wr.next.subscriptions.size).toBe(0);
    const badLedger = asArray({ seenEventIds: new Set<string>(), subscriptions: paid.subscriptions });
    expect(memberEntitlement(cfg, badLedger, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badLedger, { userId: "u1", mandateToken: "tok", idempotencyKey: "k92d" }, 110).ok).toBe(false);
    expect(createMemberRenewal(open, paid, asArray({ userId: "u1", mandateToken: "tok", idempotencyKey: "k92e" }), 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, paid, asArray({ userId: "u1", eventId: "r92", amountCents: 1500 }), 110).ok).toBe(false);
    // genuine plain objects still work on every face
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k92ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k92okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r92ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract non-plain carrier gate (body93)", () => {
  it("Date/Map/Set-carried config/request/event/ledger/catalog row/sub fails every face, plain and null-proto still work", () => {
    const asDate = <T extends object>(o: T): T => Object.assign(new Date(0), o) as T;
    const asMap = <T extends object>(o: T): T => Object.assign(new Map(), o) as T;
    const asSet = <T extends object>(o: T): T => Object.assign(new Set(), o) as T;
    for (const badCfg of [asDate(open), asMap(open), asSet(open)]) {
      expect(createMemberOrder(badCfg, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k93a" }).ok).toBe(false);
      expect(memberEntitlement(badCfg, paid, "u1", "data1", false, 100)).toBe(false);
      expect(memberEntitlement(badCfg, paid, "u1", "data1", true, 100)).toBe(false);
      const wr = applyMemberWebhook(badCfg, empty,
        { id: "w93cfg", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr.ok).toBe(false);
      expect(wr.next.subscriptions.size).toBe(0);
      expect(createMemberRenewal(badCfg, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k93r" }, 110).ok).toBe(false);
      expect(applyMemberRefund(badCfg, paid, { userId: "u1", eventId: "r93cfg", amountCents: 1500 }, 110).ok).toBe(false);
    }
    const badRow = { ...open, catalog: [asDate({ tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] })] };
    expect(createMemberOrder(badRow, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k93b" }).ok).toBe(false);
    expect(memberEntitlement(badRow, paid, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberOrder(open, asDate({ userId: "u1", tier: "entry", period: "month", idempotencyKey: "k93c" })).ok).toBe(false);
    const badEvent = asMap({ id: "w93", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 });
    const wr = applyMemberWebhook(cfg, empty, badEvent, true, 100);
    expect(wr.ok).toBe(false);
    expect(wr.next.subscriptions.size).toBe(0);
    const badLedger = asDate({ seenEventIds: new Set<string>(), subscriptions: paid.subscriptions });
    expect(memberEntitlement(cfg, badLedger, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badLedger, { userId: "u1", mandateToken: "tok", idempotencyKey: "k93d" }, 110).ok).toBe(false);
    const badSub: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      asDate({ tier: "entry", status: "active" as const, paidThroughDay: 130 })]]) };
    expect(memberEntitlement(cfg, badSub, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badSub, { userId: "u1", mandateToken: "tok", idempotencyKey: "k93e" }, 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, badSub, { userId: "u1", eventId: "r93sub", amountCents: 1500 }, 110).ok).toBe(false);
    expect(createMemberRenewal(open, paid, asSet({ userId: "u1", mandateToken: "tok", idempotencyKey: "k93f" }), 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, paid, asDate({ userId: "u1", eventId: "r93", amountCents: 1500 }), 110).ok).toBe(false);
    // genuine plain and null-prototype records still work
    const nullProto = Object.assign(Object.create(null), open) as MemberContractConfig;
    expect(createMemberOrder(nullProto, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k93ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k93okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r93ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract accessor carrier gate (body94)", () => {
  it("getter/non-enumerable/symbol-carried config/request/event/ledger/catalog row/sub fails every face, plain data still works", () => {
    const withGetter = <T extends object>(o: T, key: string, value: unknown): T => {
      const c = { ...o } as Record<string, unknown>;
      Object.defineProperty(c, key, { enumerable: true, get: () => value });
      return c as T;
    };
    const withHidden = <T extends object>(o: T, key: string, value: unknown): T => {
      const c = { ...o } as Record<string, unknown>;
      Object.defineProperty(c, key, { enumerable: false, value });
      return c as T;
    };
    const withSymbol = <T extends object>(o: T): T => {
      const c = { ...o } as Record<string | symbol, unknown>;
      c[Symbol("shadow")] = true;
      return c as T;
    };
    for (const badCfg of [
      withGetter(open, "sellable", 1),
      withHidden(open, "charging", true),
      withSymbol(open),
    ]) {
      expect(createMemberOrder(badCfg, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k94a" }).ok).toBe(false);
      expect(memberEntitlement(badCfg, paid, "u1", "data1", false, 100)).toBe(false);
      expect(memberEntitlement(badCfg, paid, "u1", "data1", true, 100)).toBe(false);
      const wr = applyMemberWebhook(badCfg, empty,
        { id: "w94cfg", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr.ok).toBe(false);
      expect(wr.next.subscriptions.size).toBe(0);
      expect(createMemberRenewal(badCfg, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k94r" }, 110).ok).toBe(false);
      expect(applyMemberRefund(badCfg, paid, { userId: "u1", eventId: "r94cfg", amountCents: 1500 }, 110).ok).toBe(false);
    }
    const badRow = { ...open, catalog: [withGetter(
      { tier: "entry", priceCents: 1500, currency: "USD", switches: ["basic", "data1"] }, "priceCents", 1500)] };
    expect(createMemberOrder(badRow, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k94b" }).ok).toBe(false);
    expect(memberEntitlement(badRow, paid, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberOrder(open, withGetter(
      { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k94c" }, "tier", "entry")).ok).toBe(false);
    const badEvent = withHidden(
      { id: "w94", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 },
      "amountCents", 1500);
    const wr = applyMemberWebhook(cfg, empty, badEvent, true, 100);
    expect(wr.ok).toBe(false);
    expect(wr.next.subscriptions.size).toBe(0);
    const badLedger = withGetter(
      { seenEventIds: new Set<string>(), subscriptions: paid.subscriptions }, "subscriptions", paid.subscriptions);
    expect(memberEntitlement(cfg, badLedger, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badLedger, { userId: "u1", mandateToken: "tok", idempotencyKey: "k94d" }, 110).ok).toBe(false);
    const badSub: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      withGetter({ tier: "entry", status: "active" as const, paidThroughDay: 130 }, "status", "active")]]) };
    expect(memberEntitlement(cfg, badSub, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badSub, { userId: "u1", mandateToken: "tok", idempotencyKey: "k94e" }, 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, badSub, { userId: "u1", eventId: "r94sub", amountCents: 1500 }, 110).ok).toBe(false);
    expect(createMemberRenewal(open, paid, withSymbol(
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k94f" }), 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, paid, withGetter(
      { userId: "u1", eventId: "r94", amountCents: 1500 }, "amountCents", 1500), 110).ok).toBe(false);
    // genuine plain data records still work on every face
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k94ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k94okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r94ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract collection carrier gate (body95)", () => {
  it("getter/hidden/symbol/extra-carried catalog/switches/lists and shadow Set/Map fail every face, plain collections still work", () => {
    const shadowArray = <T,>(items: readonly T[], mode: string): T[] => {
      const a = [...items] as T[] & Record<string | symbol, unknown>;
      if (mode === "getter") Object.defineProperty(a, "0", { enumerable: true, get: () => items[0] });
      else if (mode === "hidden") Object.defineProperty(a, "shadow", { enumerable: false, value: true });
      else if (mode === "symbol") a[Symbol("shadow")] = true;
      else a.shadow = true;
      return a;
    };
    for (const mode of ["getter", "hidden", "symbol", "extra"]) {
      const badCatalog = { ...open, catalog: shadowArray(open.catalog, mode) };
      expect(createMemberOrder(badCatalog, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k95a" }).ok).toBe(false);
      expect(memberEntitlement(badCatalog, paid, "u1", "data1", false, 100)).toBe(false);
      expect(memberEntitlement(badCatalog, paid, "u1", "data1", true, 100)).toBe(false);
      const wr = applyMemberWebhook(badCatalog, empty,
        { id: "w95cfg", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr.ok).toBe(false);
      expect(wr.next.subscriptions.size).toBe(0);
      expect(createMemberRenewal(badCatalog, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k95r" }, 110).ok).toBe(false);
      expect(applyMemberRefund(badCatalog, paid, { userId: "u1", eventId: "r95cfg", amountCents: 1500 }, 110).ok).toBe(false);
    }
    const badSwitches = { ...open, catalog: open.catalog.map((r) =>
      r.tier === "entry" ? { ...r, switches: shadowArray(r.switches, "getter") } : r) };
    expect(createMemberOrder(badSwitches, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k95b" }).ok).toBe(false);
    expect(memberEntitlement(badSwitches, paid, "u1", "data1", false, 100)).toBe(false);
    expect(memberEntitlement(badSwitches, paid, "u1", "data1", true, 100)).toBe(false);
    const badList = { ...open, hardOff: shadowArray(open.hardOff, "symbol") };
    expect(createMemberOrder(badList, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k95c" }).ok).toBe(false);
    expect(memberEntitlement(badList, paid, "u1", "data1", true, 100)).toBe(false);
    class ShadowSet extends Set<string> {}
    class ShadowMap extends Map<string, { tier: string; status: "active"; paidThroughDay: number }> {}
    const extraSet = new Set<string>() as Set<string> & Record<string, unknown>;
    extraSet.shadow = true;
    const extraMap = new Map(paid.subscriptions) as unknown as typeof paid.subscriptions & Record<string, unknown>;
    extraMap.shadow = true;
    for (const badLedger of [
      { seenEventIds: extraSet, subscriptions: paid.subscriptions },
      { seenEventIds: new ShadowSet(), subscriptions: paid.subscriptions },
      { seenEventIds: new Set<string>(), subscriptions: extraMap },
      { seenEventIds: new Set<string>(), subscriptions: new ShadowMap(paid.subscriptions as never) },
    ] as MemberLedger[]) {
      expect(memberEntitlement(cfg, badLedger, "u1", "data1", false, 100)).toBe(false);
      expect(createMemberRenewal(open, badLedger, { userId: "u1", mandateToken: "tok", idempotencyKey: "k95d" }, 110).ok).toBe(false);
      expect(applyMemberRefund(cfg, badLedger, { userId: "u1", eventId: "r95led", amountCents: 1500 }, 110).ok).toBe(false);
      const wr = applyMemberWebhook(cfg, badLedger,
        { id: "w95led", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr.ok).toBe(false);
    }
    // genuine plain collections still work on every face
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k95ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", true, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k95okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r95ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract closed-shape gate (body96)", () => {
  it("unknown extra fields on config/row/request/event/ledger/sub fail every face, exact shapes still work", () => {
    const extra = <T extends object>(o: T): T => ({ ...o, shadowGrant: true }) as T;
    const badCfg = extra(open);
    expect(createMemberOrder(badCfg, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k96a" }).ok).toBe(false);
    expect(memberEntitlement(badCfg, paid, "u1", "data1", false, 100)).toBe(false);
    expect(memberEntitlement(badCfg, paid, "u1", "data1", true, 100)).toBe(false);
    const wr = applyMemberWebhook(badCfg, empty,
      { id: "w96cfg", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
    expect(wr.ok).toBe(false);
    expect(wr.next.subscriptions.size).toBe(0);
    expect(createMemberRenewal(badCfg, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k96r" }, 110).ok).toBe(false);
    expect(applyMemberRefund(badCfg, paid, { userId: "u1", eventId: "r96cfg", amountCents: 1500 }, 110).ok).toBe(false);
    const badRow = { ...open, catalog: open.catalog.map((r) =>
      r.tier === "entry" ? extra(r) : r) };
    expect(createMemberOrder(badRow, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k96b" }).ok).toBe(false);
    expect(memberEntitlement(badRow, paid, "u1", "data1", false, 100)).toBe(false);
    expect(memberEntitlement(badRow, paid, "u1", "data1", true, 100)).toBe(false);
    expect(createMemberOrder(open, extra(
      { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k96c" })).ok).toBe(false);
    const wr2 = applyMemberWebhook(cfg, empty, extra(
      { id: "w96", type: "payment_succeeded" as const, userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }), true, 100);
    expect(wr2.ok).toBe(false);
    expect(wr2.next.subscriptions.size).toBe(0);
    const badLedger = extra({ seenEventIds: new Set<string>(), subscriptions: paid.subscriptions });
    expect(memberEntitlement(cfg, badLedger, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badLedger, { userId: "u1", mandateToken: "tok", idempotencyKey: "k96d" }, 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, badLedger, { userId: "u1", eventId: "r96led", amountCents: 1500 }, 110).ok).toBe(false);
    const badSub: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([[ "u1",
      extra({ tier: "entry", status: "active" as const, paidThroughDay: 130 }) ]]) };
    expect(memberEntitlement(cfg, badSub, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badSub, { userId: "u1", mandateToken: "tok", idempotencyKey: "k96e" }, 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, badSub, { userId: "u1", eventId: "r96sub", amountCents: 1500 }, 110).ok).toBe(false);
    expect(createMemberRenewal(open, paid, extra(
      { userId: "u1", mandateToken: "tok", idempotencyKey: "k96f" }), 110).ok).toBe(false);
    expect(applyMemberRefund(cfg, paid, extra(
      { userId: "u1", eventId: "r96", amountCents: 1500 }), 110).ok).toBe(false);
    // genuine exact-shape records still work on every face
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k96ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", true, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k96okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r96ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract inherited-field carrier gate (body97)", () => {
  it("fields supplied only by the prototype chain fail every face, own fields still work", () => {
    const proto = Object.prototype as Record<string, unknown>;
    const badCfg = { ...open } as Record<string, unknown>;
    delete badCfg.sellable;
    delete badCfg.charging;
    const badSub: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u1",
      { tier: "entry", status: "active" as const } as never]]) };
    const got: Record<string, unknown> = {};
    try {
      proto.sellable = 1;
      proto.charging = true;
      proto.paidThroughDay = 130;
      proto.amountCents = 1500;
      proto.mandateToken = "tok";
      got.orderCfg = createMemberOrder(badCfg as never,
        { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k97a" }).ok;
      got.entitleCfg = memberEntitlement(badCfg as never, paid, "u1", "data1", true, 100);
      const wr = applyMemberWebhook(badCfg as never, empty,
        { id: "w97cfg", type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      got.webhookCfg = wr.ok;
      got.webhookCfgSubs = wr.next.subscriptions.size;
      got.renewCfg = createMemberRenewal(badCfg as never, paid,
        { userId: "u1", mandateToken: "tok", idempotencyKey: "k97r" }, 110).ok;
      got.refundCfg = applyMemberRefund(badCfg as never, paid,
        { userId: "u1", eventId: "r97cfg", amountCents: 1500 }, 110).ok;
      got.entitleSub = memberEntitlement(cfg, badSub, "u1", "data1", false, 100);
      got.renewSub = createMemberRenewal(open, badSub,
        { userId: "u1", mandateToken: "tok", idempotencyKey: "k97d" }, 110).ok;
      got.refundSub = applyMemberRefund(cfg, badSub,
        { userId: "u1", eventId: "r97sub", amountCents: 1500 }, 110).ok;
      const wr2 = applyMemberWebhook(cfg, empty,
        { id: "w97", type: "payment_succeeded", userId: "u2", tier: "entry", paidThroughDay: 130 } as never, true, 100);
      got.webhookAmount = wr2.ok;
      got.webhookAmountSubs = wr2.next.subscriptions.size;
      got.orderAmount = createMemberOrder(open,
        { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k97c" }).ok;
      got.renewMandate = createMemberRenewal(open, paid,
        { userId: "u1", idempotencyKey: "k97f" } as never, 110).ok;
      got.refundAmount = applyMemberRefund(cfg, paid,
        { userId: "u1", eventId: "r97" } as never, 110).ok;
    } finally {
      delete proto.sellable;
      delete proto.charging;
      delete proto.paidThroughDay;
      delete proto.amountCents;
      delete proto.mandateToken;
    }
    expect(got).toEqual({
      orderCfg: false, entitleCfg: false, webhookCfg: false, webhookCfgSubs: 0,
      renewCfg: false, refundCfg: false,
      entitleSub: false, renewSub: false, refundSub: false,
      webhookAmount: false, webhookAmountSubs: 0,
      orderAmount: false, renewMandate: false, refundAmount: false,
    });
    // genuine own-field records still work on every face
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k97ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", true, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k97okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r97ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract unicode-normalisation identity gate (body98)", () => {
  it("decomposed/compatibility/lone-surrogate id variants fail every face, canonical ids still work", () => {
    // "u1" respelled: fullwidth, ligature-free decomposition of a
    // composed id, and a lone surrogate — each reads as / folds
    // to an existing identity downstream yet dedups and looks up
    // as a different string here (body61 shut invisible chars).
    const variants = ["\uff55\uff11", "u\u03011", "u1\ud800", "e\ufb01"];
    for (const bad of variants) {
      expect(createMemberOrder(open, { userId: bad, tier: "entry", period: "month", idempotencyKey: "k98a" }).ok).toBe(false);
      expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: bad }).ok).toBe(false);
      const wr = applyMemberWebhook(cfg, empty,
        { id: bad, type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr.ok).toBe(false);
      expect(wr.next.subscriptions.size).toBe(0);
      const wr2 = applyMemberWebhook(cfg, empty,
        { id: "w98", type: "payment_succeeded", userId: bad, tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr2.ok).toBe(false);
      expect(wr2.next.subscriptions.size).toBe(0);
      expect(memberEntitlement(cfg, paid, bad, "data1", false, 100)).toBe(false);
      expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: bad, idempotencyKey: "k98r" }, 110).ok).toBe(false);
      expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: bad, amountCents: 1500 }, 110).ok).toBe(false);
    }
    // a ledger carrying a variant id/key is malformed whole
    const badLedger: MemberLedger = { seenEventIds: new Set(["\uff45\uff11"]), subscriptions: paid.subscriptions };
    expect(memberEntitlement(cfg, badLedger, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badLedger, { userId: "u1", mandateToken: "tok", idempotencyKey: "k98d" }, 110).ok).toBe(false);
    // genuine canonical ids (incl. composed unicode) still work
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k98ok" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", true, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k98okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r98ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

describe("member contract homoglyph identity gate (body99)", () => {
  it("confusable-script and default-ignorable id variants fail every face, genuine ids still work", () => {
    // "e1"/"u1" respelled with Cyrillic/Greek homoglyphs, a
    // variation selector, a combining grapheme joiner and a tag
    // character — each reads as an existing identity yet dedups
    // and looks up as a different string here (body61 shut the
    // common invisible format characters, body98 shut
    // decomposed/compatibility spellings).
    const variants = ["\u04351", "u\u0430", "\u03bf1", "u1\ufe0f", "u1\u034f", "u1\udb40\udc67"];
    for (const bad of variants) {
      expect(createMemberOrder(open, { userId: bad, tier: "entry", period: "month", idempotencyKey: "k99a" }).ok).toBe(false);
      expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: bad }).ok).toBe(false);
      const wr = applyMemberWebhook(cfg, empty,
        { id: bad, type: "payment_succeeded", userId: "u2", tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr.ok).toBe(false);
      expect(wr.next.subscriptions.size).toBe(0);
      const wr2 = applyMemberWebhook(cfg, empty,
        { id: "w99", type: "payment_succeeded", userId: bad, tier: "entry", amountCents: 1500, paidThroughDay: 130 }, true, 100);
      expect(wr2.ok).toBe(false);
      expect(wr2.next.subscriptions.size).toBe(0);
      expect(memberEntitlement(cfg, paid, bad, "data1", false, 100)).toBe(false);
      expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: bad, idempotencyKey: "k99r" }, 110).ok).toBe(false);
      expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: bad, amountCents: 1500 }, 110).ok).toBe(false);
    }
    // a ledger carrying a homoglyph id/key is malformed whole
    const badLedger: MemberLedger = { seenEventIds: new Set(["\u04351"]), subscriptions: paid.subscriptions };
    expect(memberEntitlement(cfg, badLedger, "u1", "data1", false, 100)).toBe(false);
    expect(createMemberRenewal(open, badLedger, { userId: "u1", mandateToken: "tok", idempotencyKey: "k99d" }, 110).ok).toBe(false);
    const badSubs: MemberLedger = { seenEventIds: new Set(), subscriptions: new Map([["u\u0430",
      { tier: "entry", status: "active" as const, paidThroughDay: 130 }]]) };
    expect(memberEntitlement(cfg, badSubs, "u\u0430", "data1", false, 100)).toBe(false);
    // genuine ids (incl. single-script non-Latin) still work
    expect(createMemberOrder(open, { userId: "u1", tier: "entry", period: "month", idempotencyKey: "k99ok" }).ok).toBe(true);
    expect(createMemberOrder(open, { userId: "\u7528\u62371", tier: "entry", period: "month", idempotencyKey: "k99ok2" }).ok).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", false, 100)).toBe(true);
    expect(memberEntitlement(cfg, paid, "u1", "data1", true, 100)).toBe(true);
    expect(createMemberRenewal(open, paid, { userId: "u1", mandateToken: "tok", idempotencyKey: "k99okr" }, 110).ok).toBe(true);
    expect(applyMemberRefund(cfg, paid, { userId: "u1", eventId: "r99ok", amountCents: 1500 }, 110).ok).toBe(true);
  });
});

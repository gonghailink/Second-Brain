// Membership account record (掌舵人 2026-12-23 16:20):
// every account carries a full queryable record — tier,
// switches, orders, payments, upgrades/downgrades, capacity,
// devices, data packs, expiry and renewals. Append-only
// ledger derived inside the payment-derived membership
// system: the owner reads their own record, an admin audits
// any account, everyone else is denied (fail-closed).
// Plan-only face: price=null, purchasable=false, sellable=0
// until payment opening is approved; no real charge here.
import { PACKAGE_FOUR_TIER_QUOTAS, type PackageFourTierName } from "./package-four-tier-core";

export type AccountRecordEventKind =
  | "register" | "tier_change" | "switch" | "order" | "payment"
  | "upgrade" | "downgrade" | "capacity" | "device" | "data_pack"
  | "expire" | "renew";

export interface AccountRecordEvent {
  seq: number;
  account_id: string;
  kind: AccountRecordEventKind;
  at: string;
  tier: PackageFourTierName | null;
  detail_zh: string;
  order_ref: string | null;
  expires_at: string | null;
}

const KINDS: AccountRecordEventKind[] = [
  "register", "tier_change", "switch", "order", "payment",
  "upgrade", "downgrade", "capacity", "device", "data_pack",
  "expire", "renew",
];
const TIERS = Object.keys(PACKAGE_FOUR_TIER_QUOTAS) as PackageFourTierName[];
const isTier = (v: unknown): v is PackageFourTierName =>
  typeof v === "string" && (TIERS as string[]).includes(v);
const isIso = (v: unknown): v is string =>
  typeof v === "string" && !Number.isNaN(Date.parse(v));

export function appendAccountRecord(
  ledger: AccountRecordEvent[],
  input: {
    accountId: unknown; kind: unknown; at: unknown;
    tier?: unknown; detailZh?: unknown;
    orderRef?: unknown; expiresAt?: unknown;
  },
) {
  if (typeof input.accountId !== "string" || !input.accountId)
    return { ok: false as const, reason: "unknown_account" };
  if (typeof input.kind !== "string" || !(KINDS as string[]).includes(input.kind))
    return { ok: false as const, reason: "unknown_kind" };
  if (!isIso(input.at)) return { ok: false as const, reason: "bad_time" };
  if (input.tier !== undefined && input.tier !== null && !isTier(input.tier))
    return { ok: false as const, reason: "unknown_tier" };
  if (input.expiresAt !== undefined && input.expiresAt !== null && !isIso(input.expiresAt))
    return { ok: false as const, reason: "bad_expiry" };
  const mine = ledger.filter((e) => e.account_id === input.accountId);
  const last = mine[mine.length - 1];
  // Append-only: time never goes backwards within an account.
  if (last && Date.parse(input.at) < Date.parse(last.at))
    return { ok: false as const, reason: "time_goes_backwards" };
  const event: AccountRecordEvent = {
    seq: (last?.seq ?? 0) + 1,
    account_id: input.accountId,
    kind: input.kind as AccountRecordEventKind,
    at: input.at,
    tier: isTier(input.tier) ? input.tier : null,
    detail_zh: typeof input.detailZh === "string" ? input.detailZh : "",
    order_ref: typeof input.orderRef === "string" ? input.orderRef : null,
    expires_at: isIso(input.expiresAt) ? input.expiresAt : null,
  };
  return { ok: true as const, event, ledger: [...ledger, event] };
}

// Ledger integrity: a stored ledger is only trusted when its
// per-account chain is intact — seq contiguous from 1, time
// never backwards, kind/tier/expiry all known values. A deleted
// payment, a duplicated seq or a forged kind breaks the chain
// and queries fail closed instead of deriving state from it.
export function verifyAccountLedger(
  ledger: AccountRecordEvent[],
  accountId: unknown,
) {
  if (typeof accountId !== "string" || !accountId)
    return { ok: false as const, reason: "unknown_account", at_seq: 0 };
  const mine = ledger
    .filter((e) => e.account_id === accountId)
    .sort((a, b) => a.seq - b.seq);
  let prevAt = -Infinity;
  for (let i = 0; i < mine.length; i++) {
    const e = mine[i];
    if (e.seq !== i + 1)
      return { ok: false as const, reason: "seq_gap", at_seq: e.seq };
    if (!(KINDS as string[]).includes(e.kind))
      return { ok: false as const, reason: "unknown_kind", at_seq: e.seq };
    if (e.tier !== null && !isTier(e.tier))
      return { ok: false as const, reason: "unknown_tier", at_seq: e.seq };
    if (!isIso(e.at))
      return { ok: false as const, reason: "bad_time", at_seq: e.seq };
    if (e.expires_at !== null && !isIso(e.expires_at))
      return { ok: false as const, reason: "bad_expiry", at_seq: e.seq };
    const at = Date.parse(e.at);
    if (at < prevAt)
      return { ok: false as const, reason: "time_goes_backwards", at_seq: e.seq };
    prevAt = at;
  }
  return { ok: true as const, event_count: mine.length, last_seq: mine.length };
}

export function queryAccountRecord(
  ledger: AccountRecordEvent[],
  input: { accountId: unknown; viewerId: unknown; viewerIsAdmin?: unknown },
) {
  if (typeof input.accountId !== "string" || !input.accountId)
    return { ok: false as const, reason: "unknown_account" };
  const isOwner = input.viewerId === input.accountId;
  const isAdmin = input.viewerIsAdmin === true;
  if (!isOwner && !isAdmin) return { ok: false as const, reason: "forbidden" };
  const integrity = verifyAccountLedger(ledger, input.accountId);
  if (!integrity.ok) return { ok: false as const, reason: "ledger_broken" };
  const events = ledger
    .filter((e) => e.account_id === input.accountId)
    .sort((a, b) => a.seq - b.seq);
  // Current state derived from the ledger, never stored apart.
  let tier: PackageFourTierName = "free";
  let expiresAt: string | null = null;
  const dataPacks: string[] = [];
  for (const e of events) {
    if (e.tier) tier = e.tier;
    if (e.expires_at) expiresAt = e.expires_at;
    if (e.kind === "data_pack" && e.detail_zh) dataPacks.push(e.detail_zh);
    if (e.kind === "expire" || e.kind === "downgrade") { tier = "free"; expiresAt = null; }
  }
  const quota = PACKAGE_FOUR_TIER_QUOTAS[tier];
  return {
    ok: true as const,
    account_id: input.accountId,
    viewer_role: isAdmin && !isOwner ? "admin_audit" : "owner",
    integrity,
    events,
    summary: {
      tier,
      storage_quota_bytes: quota.storage_quota_bytes,
      iot_device_quota: quota.iot_device_quota,
      group_quota: quota.group_quota,
      data_packs: dataPacks,
      expires_at: expiresAt,
      order_count: events.filter((e) => e.kind === "order").length,
      payment_count: events.filter((e) => e.kind === "payment").length,
      renewal_count: events.filter((e) => e.kind === "renew").length,
    },
    price: null,
    purchasable: false,
    sellable: 0,
  };
}

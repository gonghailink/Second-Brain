// Referral/agent commission enforcement (掌舵人 2026-12-23:
// 代理有用户群体售卖, 平台收百分比, 代理约40%生存;
// 一邮箱一账号含别名变体归一, 不搞养号). Revenue faces only
// displayed candidate shares — no referrer binding, no
// commission ledger, nothing stopped self-referral brushing.
// This core is the decision: a buyer binds ONE referrer ever
// (rebind to another refused, same replay idempotent), self
// referral and same-normalised-email alias referral refuse,
// commission records only on a paid/fulfilled order, once per
// order, at the admin numeric config (default agent 40%,
// retunable 0-50, corrupt fails closed). Amount comes from
// the order ledger; price_cents NULL (price=null era) records
// the rate with commission_cents null — never invented money.
export const REFERRAL_AGENT_SHARE_DEFAULT_PCT = 40;
export const REFERRAL_AGENT_SHARE_MAX_PCT = 50;

/** Valid agent share pct, or null when corrupt/out of band. */
export function validateReferralShare(v: unknown): number | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const pct = (v as Record<string, unknown>).agent_share_pct;
  if (!Number.isSafeInteger(pct)) return null;
  const p = pct as number;
  if (p < 0 || p > REFERRAL_AGENT_SHARE_MAX_PCT) return null;
  return p;
}

/** One-email-one-account normalisation: +tag stripped, dots
 *  removed for gmail/googlemail, domain folded. */
export function normaliseEmail(v: unknown): string {
  if (typeof v !== "string") return "";
  const s = v.trim().toLowerCase();
  const at = s.lastIndexOf("@");
  if (at <= 0 || at === s.length - 1) return "";
  let local = s.slice(0, at).split("+")[0];
  let domain = s.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return local ? `${local}@${domain}` : "";
}

const id = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 128) : "");

export function decideReferrerBind(input: {
  buyer_id?: unknown;
  referrer_id?: unknown;
  buyer_email?: unknown;
  referrer_email?: unknown;
  /** Existing bound referrer from the ledger, if any. */
  bound_referrer_id?: unknown;
}) {
  const buyer = id(input?.buyer_id);
  const referrer = id(input?.referrer_id);
  const bound = id(input?.bound_referrer_id);
  const base = { price: null as null, purchasable: false as const };
  if (!buyer || !referrer) {
    return { ...base, allowed: false as const, reason: "invalid_referrer" as const, duplicate: false };
  }
  if (bound) {
    return bound === referrer
      ? { ...base, allowed: true as const, reason: null, duplicate: true, referrer_id: referrer }
      : { ...base, allowed: false as const, reason: "referrer_already_bound" as const, duplicate: false };
  }
  if (buyer === referrer) {
    return { ...base, allowed: false as const, reason: "self_referral" as const, duplicate: false };
  }
  const be = normaliseEmail(input?.buyer_email);
  const re = normaliseEmail(input?.referrer_email);
  if (be && re && be === re) {
    return { ...base, allowed: false as const, reason: "self_referral_alias" as const, duplicate: false };
  }
  return { ...base, allowed: true as const, reason: null, duplicate: false, referrer_id: referrer };
}

export function decideReferralCommission(input: {
  buyer_id?: unknown;
  referrer_id?: unknown;
  order_id?: unknown;
  order_status?: unknown;
  /** Order ledger amount; null in the price=null era. */
  amount_cents?: unknown;
  /** Admin config; undefined = default 40. */
  config?: unknown;
  /** True when this order already has a commission row. */
  already_recorded?: unknown;
}) {
  const buyer = id(input?.buyer_id);
  const referrer = id(input?.referrer_id);
  const orderId = id(input?.order_id);
  const base = { price: null as null, purchasable: false as const, sellable: 0 as const };
  const pct =
    input?.config === undefined
      ? REFERRAL_AGENT_SHARE_DEFAULT_PCT
      : validateReferralShare(input.config);
  if (pct === null) {
    return { ...base, allowed: false as const, reason: "referral_share_invalid" as const, agent_share_pct: null, commission_cents: null };
  }
  const shares = { agent_share_pct: pct, platform_share_pct: 100 - pct };
  if (!buyer || !orderId) {
    return { ...base, ...shares, allowed: false as const, reason: "invalid_order" as const, commission_cents: null };
  }
  if (!referrer) {
    return { ...base, ...shares, allowed: false as const, reason: "no_referrer_bound" as const, commission_cents: null };
  }
  if (buyer === referrer) {
    return { ...base, ...shares, allowed: false as const, reason: "self_referral" as const, commission_cents: null };
  }
  if (input?.already_recorded === true) {
    return { ...base, ...shares, allowed: true as const, reason: null, duplicate: true, referrer_id: referrer, amount_cents: typeof input?.amount_cents === "number" ? input.amount_cents : null, commission_cents: null };
  }
  if (input?.order_status !== "paid" && input?.order_status !== "fulfilled") {
    return { ...base, ...shares, allowed: false as const, reason: "order_not_paid" as const, commission_cents: null };
  }
  const amount = input?.amount_cents;
  if (amount !== null && amount !== undefined &&
      (!Number.isSafeInteger(amount) || (amount as number) < 0)) {
    return { ...base, ...shares, allowed: false as const, reason: "invalid_amount" as const, commission_cents: null };
  }
  return {
    ...base, ...shares,
    allowed: true as const, reason: null, duplicate: false,
    referrer_id: referrer, order_id: orderId,
    amount_cents: typeof amount === "number" ? amount : null,
    commission_cents:
      typeof amount === "number" ? Math.floor((amount * pct) / 100) : null,
  };
}

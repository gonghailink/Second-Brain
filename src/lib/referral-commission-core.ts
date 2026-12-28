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

// Own-enumerable snapshot, read once: prototype-inherited
// buyer/referrer/config fields impersonated declared input,
// throwing getters crashed these fail-closed decisions, and
// flipping getters could pass one gate as one order/amount and
// record another. Producer shape is plain JSON: own,
// enumerable, declared keys only.
function snapshot(v: unknown, declared: string[]): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const names = Object.getOwnPropertyNames(v);
  if (Object.getOwnPropertySymbols(v).length > 0 ||
      names.some((k) => !declared.includes(k) ||
        !Object.getOwnPropertyDescriptor(v, k)?.enumerable)) return null;
  const snap: Record<string, unknown> = Object.create(null);
  try {
    for (const k of names) snap[k] = (v as Record<string, unknown>)[k];
  } catch { return null; }
  return snap;
}

const hasLoneSurrogate = (s: string) => {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
};

/** Valid agent share pct, or null when corrupt/out of band. */
export function validateReferralShare(v: unknown): number | null {
  // Stored config producer writes {agent_share_pct, price:null};
  // an inherited pct is nobody's admin setting, and ghost keys
  // (sellable/price numbers) must not ride along silently.
  const snap = snapshot(v, ["agent_share_pct", "price"]);
  if (!snap || (snap.price !== undefined && snap.price !== null)) return null;
  const pct = snap.agent_share_pct;
  if (!Number.isSafeInteger(pct)) return null;
  const p = pct as number;
  if (p < 0 || p > REFERRAL_AGENT_SHARE_MAX_PCT) return null;
  return p;
}

/** One-email-one-account normalisation: +tag stripped, dots
 *  removed for gmail/googlemail, domain folded. */
export function normaliseEmail(v: unknown): string {
  if (typeof v !== "string" || v.length > 320 || hasLoneSurrogate(v)) return "";
  const s = v.trim().toLowerCase();
  if (/[\s\u0000-\u001f\u007f]/.test(s)) return "";
  const at = s.lastIndexOf("@");
  if (at <= 0 || at === s.length - 1 || at !== s.indexOf("@")) return "";
  let local = s.slice(0, at).split("+")[0];
  let domain = s.slice(at + 1);
  if (domain === "googlemail.com") domain = "gmail.com";
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return local ? `${local}@${domain}` : "";
}

// Producer ids are bounded clean strings. Slicing at 128 made
// two distinct long ids collide (false duplicate/self), and a
// lone-surrogate id encodes to U+FFFD and collides likewise;
// malformed ids are refused, never truncated into another id.
const id = (v: unknown): string => {
  if (typeof v !== "string") return "";
  const s = v.trim();
  return s.length >= 1 && s.length <= 128 && !hasLoneSurrogate(s) &&
    !/[\s\u0000-\u001f\u007f]/.test(s) ? s : "";
};
const present = (v: unknown) => v !== undefined && v !== null && v !== "";

export function decideReferrerBind(input: {
  buyer_id?: unknown;
  referrer_id?: unknown;
  buyer_email?: unknown;
  referrer_email?: unknown;
  /** Existing bound referrer from the ledger, if any. */
  bound_referrer_id?: unknown;
}) {
  const snap = snapshot(input, ["buyer_id", "referrer_id", "buyer_email",
    "referrer_email", "bound_referrer_id"]);
  const base = { price: null as null, purchasable: false as const };
  if (!snap) {
    return { ...base, allowed: false as const, reason: "invalid_referrer" as const, duplicate: false };
  }
  const buyer = id(snap.buyer_id);
  const referrer = id(snap.referrer_id);
  const bound = id(snap.bound_referrer_id);
  // A polluted bound referrer must not be ignored into a rebind.
  if (present(snap.bound_referrer_id) && !bound) {
    return { ...base, allowed: false as const, reason: "invalid_referrer" as const, duplicate: false };
  }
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
  const be = normaliseEmail(snap.buyer_email);
  const re = normaliseEmail(snap.referrer_email);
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
  const snap = snapshot(input, ["buyer_id", "referrer_id", "order_id",
    "order_status", "amount_cents", "config", "already_recorded"]);
  const base = { price: null as null, purchasable: false as const, sellable: 0 as const };
  if (!snap) {
    return { ...base, allowed: false as const, reason: "invalid_order" as const, agent_share_pct: null, commission_cents: null };
  }
  const buyer = id(snap.buyer_id);
  const referrer = id(snap.referrer_id);
  const orderId = id(snap.order_id);
  const pct =
    snap.config === undefined
      ? REFERRAL_AGENT_SHARE_DEFAULT_PCT
      : validateReferralShare(snap.config);
  if (pct === null) {
    return { ...base, allowed: false as const, reason: "referral_share_invalid" as const, agent_share_pct: null, commission_cents: null };
  }
  const shares = { agent_share_pct: pct, platform_share_pct: 100 - pct };
  if (!buyer || !orderId) {
    return { ...base, ...shares, allowed: false as const, reason: "invalid_order" as const, commission_cents: null };
  }
  if (!referrer) {
    return { ...base, ...shares, allowed: false as const,
      reason: (present(snap.referrer_id) ? "invalid_referrer" : "no_referrer_bound") as "invalid_referrer" | "no_referrer_bound",
      commission_cents: null };
  }
  if (buyer === referrer) {
    return { ...base, ...shares, allowed: false as const, reason: "self_referral" as const, commission_cents: null };
  }
  if (snap.already_recorded !== undefined && typeof snap.already_recorded !== "boolean") {
    return { ...base, ...shares, allowed: false as const, reason: "invalid_order" as const, commission_cents: null };
  }
  const amount = snap.amount_cents;
  // Cap keeps amount*pct exact integer arithmetic; the duplicate
  // path previously echoed NaN/Infinity/negative amounts raw.
  if (amount !== null && amount !== undefined &&
      (!Number.isSafeInteger(amount) || (amount as number) < 0 ||
       (amount as number) > 100_000_000_000)) {
    return { ...base, ...shares, allowed: false as const, reason: "invalid_amount" as const, commission_cents: null };
  }
  if (snap.already_recorded === true) {
    return { ...base, ...shares, allowed: true as const, reason: null, duplicate: true, referrer_id: referrer, amount_cents: typeof amount === "number" ? amount : null, commission_cents: null };
  }
  if (snap.order_status !== "paid" && snap.order_status !== "fulfilled") {
    return { ...base, ...shares, allowed: false as const, reason: "order_not_paid" as const, commission_cents: null };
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

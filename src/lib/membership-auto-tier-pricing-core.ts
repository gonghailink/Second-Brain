// Four-tier auto-grading × flexible pricing alignment
// (掌舵人 2026-12-23 16:16 flexible pricing + 16:19 register
// auto free tier, verified payment auto-upgrades). The two
// organs existed side by side but were not joined: a verified
// payment could plan an upgrade with no quote at all, so an
// unset price (price=null, not on sale) or a stale/mismatched
// amount could still open switches. This join is fail-closed:
// register -> free tier quoted 0; payment upgrade/renew must
// carry a flexible-pricing quote for the target tier/term/
// region/data-packs, paid amount must equal the quote, and the
// quote config version must be current. Entry tier chooses at
// most one data source; medium/advanced packs are selective
// single-buy. The quoted term also derives the lifecycle months
// (monthly/quarterly/semiannual/annual = 1/3/6/12): a caller
// termMonths that disagrees with the quoted term is rejected, so
// paying a monthly quote can never mint a 12-month expiry.
// Reminder/grace day config forwards to the lifecycle core
// (configurable, defaults only); stray config on non-paid
// events fails closed there instead of being dropped here.
// Pricing still never opens payment by itself:
// price=null, purchasable=false, sellable=0 until opening.
import { planAutoTier, type AutoTierEvent } from "./membership-auto-tier-core";
import {
  quoteFlexiblePrice,
  resolveRenewalPrice,
  validateFlexiblePricingConfig,
  type FlexiblePricingConfig,
  type FlexTerm,
  type FlexTier,
} from "./flexible-pricing-core";

export function planPricedAutoTier(input: {
  event: AutoTierEvent;
  userId: unknown;
  currentTier?: unknown;
  targetTier?: unknown;
  paymentVerified?: unknown;
  orderRef?: unknown;
  config: FlexiblePricingConfig;
  term?: FlexTerm;
  region_tier?: string;
  data_packs?: string[];
  paid_cents?: unknown;
  quote_config_version?: unknown;
  locked_cents?: unknown;
  cycles_since_lock?: unknown;
  locked_term?: unknown;
  locked_region_tier?: unknown;
  locked_data_packs?: unknown;
  currentExpiresAt?: unknown;
  termMonths?: unknown;
  now?: unknown;
  reminderDays?: unknown;
  graceDays?: unknown;
}) {
  // Join input shape: this is the money gate between quote and
  // upgrade, but its own input had no gate — null input threw, a
  // string data_packs iterated char-by-char as pack names, a
  // numeric one threw, and ghost keys (sellable/purchasable)
  // beside the declared fields were silently swallowed while
  // the caller believed they took effect. Declared keys only,
  // data_packs a dense string list (null = absent, same rule as
  // the date fields below); anything else fails closed.
  const DECLARED_KEYS = [
    "event", "userId", "currentTier", "targetTier", "paymentVerified",
    "orderRef", "config", "term", "region_tier", "data_packs",
    "paid_cents", "quote_config_version", "locked_cents", "cycles_since_lock",
    "locked_term", "locked_region_tier", "locked_data_packs", "currentExpiresAt",
    "termMonths", "now", "reminderDays", "graceDays",
  ];
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { ok: false as const, reason: "input_invalid" };
  // Own-enumerable snapshot, read once (same face planAutoTier
  // already has): Object.keys alone let prototype-inherited
  // declared fields impersonate the join input
  // (Object.create({event:"payment_succeeded",paid_cents:...})
  // planned a payment nobody declared), hid non-enumerable/
  // symbol ghost keys, and every later input.* read re-invoked
  // caller getters — a throwing getter crashed this money
  // gate, and a flipping term getter quoted monthly, then
  // TERM_MONTHS[input.term] read annual and minted a 12-month
  // expiry on a monthly payment, the exact drift the term join
  // exists to stop. Producer shape is plain JSON: own,
  // enumerable, declared keys only, snapshotted once; the pack
  // lists snapshot the same way (dense own indices, read once).
  const ownNames = Object.getOwnPropertyNames(input);
  if (Object.getOwnPropertySymbols(input).length > 0 ||
      ownNames.some((k) => !DECLARED_KEYS.includes(k) ||
        !Object.getOwnPropertyDescriptor(input, k)?.enumerable))
    return { ok: false as const, reason: "input_invalid" };
  const snap: Record<string, unknown> = Object.create(null);
  try {
    for (const k of ownNames) snap[k] = (input as Record<string, unknown>)[k];
  } catch {
    return { ok: false as const, reason: "input_unreadable" };
  }
  const snapPacks = (v: unknown): string[] | null | undefined => {
    if (v === undefined || v === null) return v;
    if (!Array.isArray(v) || Object.getOwnPropertySymbols(v).length > 0 ||
        Object.getOwnPropertyNames(v).some((k) => k !== "length" &&
          (!/^(0|[1-9]\d*)$/.test(k) || Number(k) >= v.length ||
            !Object.getOwnPropertyDescriptor(v, k)?.enumerable)) ||
        Object.keys(v).length !== v.length) return undefined;
    const out: string[] = [];
    try {
      for (let i = 0; i < v.length; i++) {
        const p: unknown = v[i];
        if (typeof p !== "string") return undefined;
        out.push(p);
      }
    } catch { return undefined; }
    return out;
  };
  const dataPacks = snapPacks(snap.data_packs);
  const lockedPacksSnap = snapPacks(snap.locked_data_packs);
  if ((snap.data_packs !== undefined && snap.data_packs !== null && dataPacks === undefined) ||
      (snap.locked_data_packs !== undefined && snap.locked_data_packs !== null && lockedPacksSnap === undefined))
    return { ok: false as const, reason: "input_invalid" };
  snap.data_packs = dataPacks;
  snap.locked_data_packs = lockedPacksSnap;
  input = snap as typeof input;
  const packs = [...new Set(input.data_packs ?? [])];
  // JSON callers send null for an absent date: null is absence,
  // not half a date pair. Without this, one-null-one-date got a
  // misleading invalid_* from the lifecycle core instead of the
  // incomplete_* half-date reason, and both-null (dateless, a
  // supported shape) was rejected outright.
  const hasExpiry = input.currentExpiresAt !== undefined && input.currentExpiresAt !== null;
  const hasNow = input.now !== undefined && input.now !== null;
  // Same null-is-absence rule for the date config: JSON null
  // termMonths/reminderDays/graceDays must not read as a stray
  // term or an invalid day config.
  // Explicit lifecycle fields only: spreading the whole priced
  // input leaked config/term/paid_cents ghost keys into
  // planAutoTier, whose exact-shape gate now rejects them.
  const dated = {
    event: input.event,
    userId: input.userId,
    currentTier: input.currentTier,
    targetTier: input.targetTier,
    paymentVerified: input.paymentVerified,
    orderRef: input.orderRef,
    currentExpiresAt: hasExpiry ? input.currentExpiresAt : undefined,
    now: hasNow ? input.now : undefined,
    termMonths: input.termMonths ?? undefined,
    reminderDays: input.reminderDays ?? undefined,
    graceDays: input.graceDays ?? undefined };

  // Pricing fields only belong to payment_succeeded/renew.
  // On register/refund/expire/downgrade a stray term/region/
  // paid amount/quote version (or packs off-register, whose
  // register reason stays free_tier_no_data_packs) was silently
  // swallowed: register+term=annual+paid_cents read as a paid
  // annual plan while the join quoted free 0, refund+paid_cents
  // read as a priced refund while no money moved. Same
  // fail-closed rule as stray termMonths/dates/day-config;
  // null is absence, same as the date fields above.
  // Old-user price lock (locked 2 cycles, then +10%/cycle cap)
  // belongs to renew only. resolveRenewalPrice existed with no
  // caller, so a locked renewal still had to pay the current
  // quote — the lock promise silently broken at the money gate.
  const hasLock = input.locked_cents !== undefined && input.locked_cents !== null;
  const hasCycles = input.cycles_since_lock !== undefined && input.cycles_since_lock !== null;
  // The locked cents are an absolute amount for one basket
  // (term x region x packs): a monthly lock carried into an
  // annual renewal bought twelve months for one month's locked
  // price, and a pack-free lock capped a pack renewal. The
  // basket fields name what was locked; they belong to renew
  // with the lock itself, nowhere else.
  const hasBasketTerm = input.locked_term !== undefined && input.locked_term !== null;
  const hasBasketRegion = input.locked_region_tier !== undefined && input.locked_region_tier !== null;
  const hasBasketPacks = input.locked_data_packs !== undefined && input.locked_data_packs !== null;
  const hasAnyBasket = hasBasketTerm || hasBasketRegion || hasBasketPacks;
  if (input.event !== "renew" && (hasLock || hasCycles || hasAnyBasket))
    return { ok: false as const, reason: "unexpected_pricing_fields" };
  if (
    input.event === "register" || input.event === "refund" ||
    input.event === "expire" || input.event === "downgrade"
  ) {
    if (
      (input.term !== undefined && input.term !== null) ||
      (input.region_tier !== undefined && input.region_tier !== null) ||
      (input.paid_cents !== undefined && input.paid_cents !== null) ||
      (input.quote_config_version !== undefined && input.quote_config_version !== null) ||
      (input.event !== "register" && packs.length > 0)
    ) return { ok: false as const, reason: "unexpected_pricing_fields" };
  }

  if (input.event === "register") {
    // A term on a free registration derives nothing — reject
    // instead of silently swallowing the caller's expectation.
    if (dated.termMonths !== undefined)
      return { ok: false as const, reason: "term_months_not_applicable" };
    if (dated.reminderDays !== undefined || dated.graceDays !== undefined)
      return { ok: false as const, reason: "unexpected_day_config" };
    // Registration has no expiry context: half (or all) of a date
    // pair was dropped here before planAutoTier could reject it,
    // silently swallowing the caller's expectation.
    if (hasExpiry || hasNow)
      return { ok: false as const, reason: "unexpected_dates" };
    if (packs.length > 0) return { ok: false as const, reason: "free_tier_no_data_packs" };
    // Register quotes 0 at a config version — a pricing claim.
    // A tampered config must never quote, here either: without
    // this gate a forged version (999 beside an empty audit)
    // read downstream as the current pricing version.
    if (!validateFlexiblePricingConfig(input.config).ok)
      return { ok: false as const, reason: "config_invalid" };
    // Forward tier fields too: dropping them here swallowed a
    // stray targetTier=advanced before the core could reject it.
    const r = planAutoTier({ event: "register", userId: input.userId, currentTier: input.currentTier, targetTier: input.targetTier, orderRef: input.orderRef, paymentVerified: input.paymentVerified });
    if (!r.ok) return r;
    return { ...r, quoted_price_cents: 0, config_version: input.config?.version ?? null } as typeof r & { quoted_price_cents: 0; config_version: number | null; term?: undefined; term_months?: undefined; due_price_cents?: undefined; due_summary_zh?: undefined; price_lock_applied?: undefined; price_lock_saved_cents?: undefined };
  }

  if (input.event === "payment_succeeded" || input.event === "renew") {
    const target = input.targetTier;
    if (target === "entry" && packs.length > 1)
      return { ok: false as const, reason: "entry_one_data_source_only" };
    if (target === "free" && packs.length > 0)
      return { ok: false as const, reason: "free_tier_no_data_packs" };
    if (typeof target !== "string" || !input.term || !input.region_tier)
      return { ok: false as const, reason: "quote_inputs_required" };
    const quote = quoteFlexiblePrice(input.config, {
      tier: target as FlexTier,
      term: input.term,
      region_tier: input.region_tier,
      data_packs: packs,
    });
    if (quote.price_cents === null) {
      // Only a genuinely pending basket is price-pending. Every
      // other null quote — corrupt config, malformed basket,
      // overflow, below-minimum — collapsed into
      // price_pending_no_upgrade, so the admin waited to set a
      // price already set while the real cause stayed
      // invisible. Keep the quote's own reason, fail-closed
      // either way; pending carries its named legs so the
      // caller can say what the admin must set.
      const pending = quote.reason === "price_pending" ||
        quote.reason === "pack_price_pending";
      return {
        ok: false as const,
        reason: pending ? "price_pending_no_upgrade" : quote.reason,
        pending_legs: quote.pending_legs,
        pending_zh: quote.pending_zh,
      };
    }
    if (input.quote_config_version !== quote.config_version)
      return { ok: false as const, reason: "quote_config_version_stale" };
    // Renewal due price: current quote, capped by the old-user
    // lock when carried. Half a lock pair, or a malformed lock
    // (zero lock beside a paid quote, negative cycles), fails
    // closed — never silently renews at current or at free.
    let dueCents = quote.price_cents;
    let priceLockApplied = false;
    if (input.event === "renew" && (hasLock || hasCycles || hasAnyBasket)) {
      if (hasLock !== hasCycles || (!hasLock && hasAnyBasket))
        return { ok: false as const, reason: "incomplete_price_lock" };
      if (!hasBasketTerm || !hasBasketRegion || !hasBasketPacks)
        return { ok: false as const, reason: "incomplete_price_lock_basket" };
      const lockedPacks = [...new Set(input.locked_data_packs as string[])].sort();
      if (
        input.locked_term !== input.term ||
        input.locked_region_tier !== input.region_tier ||
        lockedPacks.length !== packs.length ||
        !lockedPacks.every((p, i) => p === [...packs].sort()[i])
      ) return { ok: false as const, reason: "price_lock_basket_mismatch" };
      const due = resolveRenewalPrice({
        locked_cents: input.locked_cents as number,
        current_cents: quote.price_cents,
        cycles_since_lock: input.cycles_since_lock as number,
      });
      if (due === null)
        return { ok: false as const, reason: "price_lock_invalid" };
      dueCents = due;
      priceLockApplied = due !== quote.price_cents;
    }
    if (input.paid_cents !== dueCents)
      return { ok: false as const, reason: "paid_amount_mismatch_quote" };
    const TERM_MONTHS: Record<FlexTerm, number> = {
      monthly: 1, quarterly: 3, semiannual: 6, annual: 12,
    };
    const termMonths = TERM_MONTHS[input.term];
    if (termMonths === undefined)
      return { ok: false as const, reason: "quote_inputs_required" };
    if (dated.termMonths !== undefined && dated.termMonths !== termMonths)
      return { ok: false as const, reason: "term_months_mismatch_quote" };
    // Half a date context must not be silently swallowed: an
    // upgrade carrying only the old expiry (no now) or a renewal
    // carrying only now (no old expiry) cannot derive the new
    // expiry the caller plainly expects — fail closed instead of
    // returning a plan with new_expires_at=null.
    if (input.event === "renew" && hasExpiry !== hasNow)
      return { ok: false as const, reason: "incomplete_renewal_dates" };
    if (input.event === "payment_succeeded" && hasExpiry && !hasNow)
      return { ok: false as const, reason: "incomplete_upgrade_dates" };
    // Forward the derived months only with a date context (upgrade:
    // now, renew: currentExpiresAt+now): planAutoTier fail-closes a
    // half date pair, and a dateless priced plan must not be
    // rejected for a term the quote itself proves. The quoted
    // term/months are still exposed on the plan either way.
    const hasDateContext = input.event === "renew" ? hasExpiry : hasNow;
    const r = planAutoTier(hasDateContext ? { ...dated, termMonths } : { ...dated, termMonths: undefined });
    if (!r.ok) return r;
    // Lock saving + due zh single source: the plan named only
    // price_lock_applied (a boolean), so what the lock actually
    // saves — and the sentence saying so — had to be re-derived
    // by every consumer subtracting due from quoted itself,
    // free to drift from the due actually charged. Derive both
    // from the same quoted/due read here; no lock (or a lock at
    // or above current) is an honest 0 and never claims a saving.
    const priceLockSavedCents = quote.price_cents - dueCents;
    const dueSummaryZh = priceLockApplied
      ? `续费现价${quote.price_cents}美分，老用户锁价应付${dueCents}美分，省${priceLockSavedCents}美分，未开售`
      : `${input.event === "renew" ? "续费" : ""}现价${quote.price_cents}美分，应付${dueCents}美分，未开售`;
    return { ...r, term: input.term, term_months: termMonths, quoted_price_cents: quote.price_cents, due_price_cents: dueCents, price_lock_applied: priceLockApplied, price_lock_saved_cents: priceLockSavedCents, due_summary_zh: dueSummaryZh, config_version: quote.config_version };
  }

  // refund / expire / downgrade move no money: no quote needed,
  // tier lifecycle rules in planAutoTier still fail-closed. Half
  // a date pair here is just as silent: downgrade with only now
  // cannot schedule its effective date, expire with only now
  // proves nothing about the old expiry — fail closed. A stray
  // termMonths derives no expiry on these events either.
  if (dated.termMonths !== undefined)
    return { ok: false as const, reason: "term_months_not_applicable" };
  if ((input.event === "downgrade" || input.event === "expire") && hasExpiry !== hasNow)
    return { ok: false as const, reason: input.event === "downgrade"
      ? "incomplete_downgrade_dates" : "incomplete_expire_dates" };
  // Refund is immediate, but half a date pair still proves
  // nothing about the term being refunded — same fail-closed
  // rule; a complete pair (or none) is not rejected.
  if (input.event === "refund" && hasExpiry !== hasNow)
    return { ok: false as const, reason: "incomplete_refund_dates" };
  const r = planAutoTier(dated);
  if (!r.ok) return r;
  // No money moves here, so a tampered pricing config does not
  // block the lifecycle — but it lends no version either.
  const configVersion = validateFlexiblePricingConfig(input.config).ok
    ? input.config.version : null;
  return { ...r, quoted_price_cents: null, config_version: configVersion } as typeof r & { quoted_price_cents: null; config_version: number | null; term?: undefined; term_months?: undefined; due_price_cents?: undefined; due_summary_zh?: undefined; price_lock_applied?: undefined; price_lock_saved_cents?: undefined };
}

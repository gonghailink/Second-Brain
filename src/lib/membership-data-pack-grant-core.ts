// Data-pack entitlement grant (数据包权益授予, 2026-12-23):
// place_order认pack闸 only rejects (price pending / sellable=0),
// and payment_event paid refused every fresh order — a paid pack
// had nowhere to land its grant, and no expiry reclaim face.
// This core plans the grant; the mother writes it as the same
// insert-only membership_entitlement_set truth can_use reads
// (feature data_pack:<key>, action grant, expires_at). Price
// gate first: unset price never grants (不假履约); renewal
// extends from the still-live expiry, never shortens.
export const DATA_PACK_FEATURE_PREFIX = "data_pack:";
const PACK_KEY_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

export function dataPackFeature(pack: string): string {
  return DATA_PACK_FEATURE_PREFIX + pack;
}
export function packKeyOfSku(sku: string): string | null {
  if (!sku.startsWith("pack:")) return null;
  const pack = sku.slice(5);
  return PACK_KEY_RE.test(pack) ? pack : null;
}

function addMonthsUtc(ms: number, months: number): number {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}

export type DataPackGrantPlan =
  | { ok: false; reason: string }
  | {
      ok: true; pack: string; feature: string; term_months: number;
      configured_monthly_cents: number; starts_at: number;
      expires_at: number; extends_existing: boolean;
    };

export function planDataPackGrant(input: {
  sku: unknown;
  configuredMonthlyCents: unknown;
  termMonths?: unknown;
  nowMs: number;
  existingExpiresAt?: unknown;
}): DataPackGrantPlan {
  const pack = typeof input.sku === "string" ? packKeyOfSku(input.sku) : null;
  if (!pack) return { ok: false, reason: "unknown_pack_sku" };
  const cents = input.configuredMonthlyCents;
  if (cents === null || cents === undefined) {
    return { ok: false, reason: "price_pending_no_grant" };
  }
  if (!Number.isSafeInteger(cents) || (cents as number) < 0) {
    return { ok: false, reason: "price_invalid_no_grant" };
  }
  const term = input.termMonths === undefined ? 1 : input.termMonths;
  if (!Number.isSafeInteger(term) || (term as number) < 1 || (term as number) > 12) {
    return { ok: false, reason: "term_months_invalid" };
  }
  if (!Number.isFinite(input.nowMs) || input.nowMs <= 0) {
    return { ok: false, reason: "now_invalid" };
  }
  const existing =
    typeof input.existingExpiresAt === "number" &&
    Number.isFinite(input.existingExpiresAt) &&
    input.existingExpiresAt > input.nowMs
      ? input.existingExpiresAt
      : null;
  const starts = existing ?? input.nowMs;
  return {
    ok: true,
    pack,
    feature: dataPackFeature(pack),
    term_months: term as number,
    configured_monthly_cents: cents as number,
    starts_at: starts,
    expires_at: addMonthsUtc(starts, term as number),
    extends_existing: existing !== null,
  };
}

/** Expiry reclaim verdict over the latest entitlement row. */
export function dataPackGrantVerdict(
  latest: { action?: unknown; expires_at?: unknown } | null,
  nowMs: number,
): { state: "none" | "active" | "expired" | "revoked"; expires_at: number | null } {
  if (!latest) return { state: "none", expires_at: null };
  if (latest.action !== "grant") return { state: "revoked", expires_at: null };
  const exp =
    typeof latest.expires_at === "number" && Number.isFinite(latest.expires_at)
      ? latest.expires_at
      : null;
  if (exp !== null && exp <= nowMs) return { state: "expired", expires_at: exp };
  return { state: "active", expires_at: exp };
}

// Data-pack entitlement grant (数据包权益授予, 2026-12-23):
// place_order认pack闸 only rejects (price pending / sellable=0),
// and payment_event paid refused every fresh order — a paid pack
// had nowhere to land its grant, and no expiry reclaim face.
// This core plans the grant; the mother writes it as the same
// insert-only membership_entitlement_set truth can_use reads
// (feature data_pack:<key>, action grant, expires_at). Price
// gate first: unset price never grants (不假履约); renewal
// extends from the still-live expiry, never shortens.
import { DATA_CATEGORY_REGISTRY, type DataCategoryId }
  from "./data-category-registry-core";

// T3 数据包带类别维度 (2026-12-28 数据源融合): a pack grant
// now carries its information category. Category is validated
// against the 17-category registry; a licence-blocked class
// (SIPRI military_spending) never grants, and a pack keyed by
// a category id cannot claim a different category. Supply is
// still not fabricated: locks 0/17, sellable=0, price gate
// unchanged — category only names what the pack is for.
export const DATA_PACK_FEATURE_PREFIX = "data_pack:";
export const DATA_CATEGORY_FEATURE_PREFIX = "data_category:";
const CATEGORY_BY_ID = new Map(
  DATA_CATEGORY_REGISTRY.map((c) => [c.id, c]));
export function categoryOfPackKey(pack: string): DataCategoryId | null {
  return CATEGORY_BY_ID.has(pack as DataCategoryId)
    ? (pack as DataCategoryId) : null;
}
export function dataCategoryFeature(id: DataCategoryId): string {
  return DATA_CATEGORY_FEATURE_PREFIX + id;
}
const PACK_KEY_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

// Stored-row horizon: one grant term is at most 12 months and
// renewals stack from the live expiry, so a producer expiry
// can legitimately sit years out — but not centuries. A
// polluted row (old writer, hand-edited DB) with a year-9999
// or missing expiry used to read "active" forever in can_use
// and a renewal extended from that fake expiry. Ten years of
// stacked max terms is the generous producer bound; beyond
// it the row is not producer-shaped and fails closed.
export const DATA_PACK_MAX_HORIZON_MS = 10 * 366 * 86_400_000;
// Largest epoch ms still inside the 4-digit-year ISO range
// every face formats with toISOString (which throws beyond
// the Date range on extreme finite polluted values).
export const DATA_PACK_MAX_EPOCH_MS = 253_402_300_799_999;

export function validDataPackEpochMs(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
    && v > 0 && v <= DATA_PACK_MAX_EPOCH_MS;
}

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
      ok: true; pack: string; feature: string;
      category_id: DataCategoryId | null;
      category_feature: string | null; term_months: number;
      configured_monthly_cents: number; starts_at: number;
      expires_at: number; extends_existing: boolean;
    };

// Own-face: the grant input is read as an own-enumerable
// snapshot, each declared field exactly once. A prototype-
// inherited sku/configuredMonthlyCents pair used to
// impersonate a priced pack nobody paid for, ghost keys
// (sellable/price) were silently swallowed, a null input or
// throwing getter crashed the money gate, and a flipping
// cents/term getter could pass the price gate at one value
// and grant at another. Inherited fields never enter the
// snapshot; undeclared, non-enumerable or symbol keys, a
// null/non-object input or a throwing getter refuse named
// input_unreadable — no grant invented.
const GRANT_DECLARED = new Set([
  "sku", "configuredMonthlyCents", "termMonths", "nowMs",
  "existingExpiresAt", "categoryId",
]);

function snapshotGrantInput(
  input: unknown,
): Record<string, unknown> | null {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return null;
  const out: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !GRANT_DECLARED.has(key))
        return null;
      const desc = Object.getOwnPropertyDescriptor(input, key);
      if (!desc || !desc.enumerable) return null;
      out[key] = (input as Record<string, unknown>)[key];
    }
  } catch {
    return null;
  }
  return out;
}

/** Own-enumerable field read exactly once; undefined when the
 * field is inherited/absent/non-enumerable, throws marker on
 * a throwing getter. Extra own keys on a stored row are the
 * producer's business and stay unread. */
export const OWN_READ_THROW = Symbol("own-read-throw");
export function readOwnField(
  row: unknown, key: string,
): unknown {
  if (!row || typeof row !== "object") return undefined;
  try {
    const desc = Object.getOwnPropertyDescriptor(row, key);
    if (!desc || !desc.enumerable) return undefined;
    return (row as Record<string, unknown>)[key];
  } catch {
    return OWN_READ_THROW;
  }
}

export function planDataPackGrant(rawInput: {
  sku: unknown;
  configuredMonthlyCents: unknown;
  termMonths?: unknown;
  nowMs: number;
  existingExpiresAt?: unknown;
  categoryId?: unknown;
}): DataPackGrantPlan {
  const input = snapshotGrantInput(rawInput) as {
    sku: unknown; configuredMonthlyCents: unknown;
    termMonths?: unknown; nowMs: number;
    existingExpiresAt?: unknown; categoryId?: unknown;
  } | null;
  if (!input) return { ok: false, reason: "input_unreadable" };
  const pack = typeof input.sku === "string" ? packKeyOfSku(input.sku) : null;
  if (!pack) return { ok: false, reason: "unknown_pack_sku" };
  // Category dimension: explicit categoryId wins, else a
  // category-keyed pack derives its own class. Unknown or
  // licence-blocked class refuses named, before price gate.
  let categoryId: DataCategoryId | null = categoryOfPackKey(pack);
  if (input.categoryId !== undefined) {
    if (typeof input.categoryId !== "string" ||
        !CATEGORY_BY_ID.has(input.categoryId as DataCategoryId)) {
      return { ok: false, reason: "unknown_data_category" };
    }
    if (categoryId && categoryId !== input.categoryId) {
      return { ok: false, reason: "category_pack_mismatch" };
    }
    categoryId = input.categoryId as DataCategoryId;
  }
  if (categoryId && CATEGORY_BY_ID.get(categoryId)!.license_blocked) {
    return { ok: false, reason: "category_license_blocked_no_grant" };
  }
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
  if (!validDataPackEpochMs(input.nowMs)) {
    return { ok: false, reason: "now_invalid" };
  }
  // Extend only a producer-shaped live expiry; a polluted
  // far-future existing expiry is ignored (fresh term from
  // now) rather than extended into a near-permanent grant,
  // and never blocks a paid fulfilment either.
  const existing =
    validDataPackEpochMs(input.existingExpiresAt) &&
    input.existingExpiresAt > input.nowMs &&
    input.existingExpiresAt <= input.nowMs + DATA_PACK_MAX_HORIZON_MS
      ? input.existingExpiresAt
      : null;
  const starts = existing ?? input.nowMs;
  const expires = addMonthsUtc(starts, term as number);
  if (!validDataPackEpochMs(expires) || expires <= starts) {
    return { ok: false, reason: "now_invalid" };
  }
  return {
    ok: true,
    pack,
    feature: dataPackFeature(pack),
    category_id: categoryId,
    category_feature: categoryId ? dataCategoryFeature(categoryId) : null,
    term_months: term as number,
    configured_monthly_cents: cents as number,
    starts_at: starts,
    expires_at: expires,
    extends_existing: existing !== null,
  };
}

/** Expiry reclaim verdict over the latest entitlement row.
 * A producer grant always carries a numeric expires_at
 * within the stacked-term horizon; a grant row without one
 * (null/string/extreme/far-future) is polluted, not a
 * permanent grant — "invalid" fails closed in can_use and
 * never reclaims (no revoke row invented for garbage). */
export function dataPackGrantVerdict(
  latest: { action?: unknown; expires_at?: unknown } | null,
  nowMs: number,
): {
  state: "none" | "active" | "expired" | "revoked" | "invalid";
  expires_at: number | null;
} {
  if (!latest || typeof latest !== "object") {
    return { state: "none", expires_at: null };
  }
  // Own-face: an inherited action/expires_at pair used to
  // impersonate a live grant; a throwing getter crashed
  // can_use. Inherited reads absent (not a grant), a throw
  // is invalid — fail closed either way, never active.
  const action = readOwnField(latest, "action");
  if (action === OWN_READ_THROW)
    return { state: "invalid", expires_at: null };
  if (action !== "grant") return { state: "revoked", expires_at: null };
  const expiresAt = readOwnField(latest, "expires_at");
  if (!validDataPackEpochMs(nowMs) || !validDataPackEpochMs(expiresAt)) {
    return { state: "invalid", expires_at: null };
  }
  const exp = expiresAt;
  if (exp > nowMs + DATA_PACK_MAX_HORIZON_MS) {
    return { state: "invalid", expires_at: null };
  }
  if (exp <= nowMs) return { state: "expired", expires_at: exp };
  return { state: "active", expires_at: exp };
}

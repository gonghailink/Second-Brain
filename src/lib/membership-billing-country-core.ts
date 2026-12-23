// Billing-country profile supply (账单国家供给 2026-12-23): region
// pricing derives from billing country (payment country, anti-proxy),
// but package_page only forwarded a client args[0] nobody supplied —
// users had no billing-country field at all, so every quote fell to
// the honest developed default. This is that field: one row per user
// (additive table, user-layer isolated by PK, rollback no-op).
// Source matters: a payment-verified country (written by the payment
// layer when payment opens) outranks profile self-report, so a user
// cannot self-report a cheaper region over a verified one. Profile
// writes never overwrite a payment row. price stays null.
export const BILLING_COUNTRY_DDL =
  "CREATE TABLE IF NOT EXISTS membership_billing_country (user_id TEXT PRIMARY KEY, country TEXT NOT NULL CHECK (length(country) = 2), source TEXT NOT NULL CHECK (source IN ('profile','payment')), updated_at INTEGER NOT NULL)";

export type BillingCountrySource = "profile" | "payment";

interface BcDb {
  prepare(sql: string): {
    bind(...b: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
    run(): Promise<unknown>;
  };
}

/** ISO alpha-2 only, normalised uppercase; anything else is null. */
export function normalizeBillingCountry(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const c = v.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : null;
}

/** Stored field. Missing table (pre-migration) or a corrupt row reads
 *  as absent, never as a guessed country. */
export async function getBillingCountry(
  db: BcDb,
  userId: string,
): Promise<{ billing_country: string; source: BillingCountrySource } | null> {
  try {
    const row = await db
      .prepare("SELECT country, source FROM membership_billing_country WHERE user_id = ?")
      .bind(userId)
      .first<{ country: unknown; source: unknown }>();
    const country = normalizeBillingCountry(row?.country);
    if (!country) return null;
    if (row?.source !== "profile" && row?.source !== "payment") return null;
    return { billing_country: country, source: row.source };
  } catch {
    return null;
  }
}

/** Write the caller's own field. Garbage refuses before any D1 write.
 *  Profile source cannot overwrite a payment-verified row (applied
 *  false, existing returned); payment source always wins. */
export async function setBillingCountry(
  db: BcDb,
  userId: string,
  country: unknown,
  source: BillingCountrySource = "profile",
  now: number = Date.now(),
): Promise<{ billing_country: string; source: BillingCountrySource; applied: boolean }> {
  const normalized = normalizeBillingCountry(country);
  if (!normalized) throw new Error("bad_billing_country");
  if (source !== "profile" && source !== "payment") throw new Error("bad_billing_country_source");
  await db.prepare(BILLING_COUNTRY_DDL).run();
  const existing = await getBillingCountry(db, userId);
  if (existing && existing.source === "payment" && source === "profile") {
    return { ...existing, applied: false };
  }
  await db
    .prepare(
      "INSERT INTO membership_billing_country (user_id, country, source, updated_at) VALUES (?, ?, ?, ?) " +
        "ON CONFLICT(user_id) DO UPDATE SET country = excluded.country, source = excluded.source, updated_at = excluded.updated_at",
    )
    .bind(userId, normalized, source, now)
    .run();
  return { billing_country: normalized, source, applied: true };
}

/** Quote supply: stored field first (payment/profile), the legacy
 *  client-supplied arg only as fallback when no field exists yet. */
export async function resolveBillingCountry(
  db: BcDb,
  userId: string,
  fallbackArg?: unknown,
): Promise<string | undefined> {
  const stored = await getBillingCountry(db, userId);
  if (stored) return stored.billing_country;
  return normalizeBillingCountry(fallbackArg) ?? undefined;
}

// Billing-country profile supply (账单国家供给 2026-12-23): region
// pricing derives from billing country (payment country, anti-proxy),
// but package_page only forwarded a client args[0] nobody supplied —
// users had no billing-country field at all, so every quote fell to
// the honest developed default. This is that field: one row per user
// (additive table, user-layer isolated by PK, rollback no-op).
// Source matters: a payment-verified country (written by the payment
// layer when payment opens) outranks profile self-report, so a user
// cannot self-report a cheaper region over a verified one. Profile
// writes never overwrite a payment row. price stays null,
// sellable=0, purchasable=false on every return shape.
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

/** ISO alpha-2 only, normalised uppercase; anything else is null.
 *  ASCII letters only BEFORE uppercasing: "ß".toUpperCase() is
 *  "SS" and "ﬀ" is "FF", so uppercasing first let one typed
 *  character forge a two-letter billing country identity the
 *  user never entered. */
export function normalizeBillingCountry(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 8) return null;
  const c = v.trim();
  return /^[A-Za-z]{2}$/.test(c) ? c.toUpperCase() : null;
}

function validUserId(v: unknown): v is string {
  return typeof v === "string" && v.length > 0 && v.length <= 256 &&
    !/[\uD800-\uDFFF]/.test(v.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ""));
}

/** Stored field. Missing table (pre-migration) or a corrupt row reads
 *  as absent, never as a guessed country. */
export async function getBillingCountry(
  db: BcDb,
  userId: string,
): Promise<{ billing_country: string; source: BillingCountrySource; price: null; sellable: 0; purchasable: false } | null> {
  if (!validUserId(userId)) return null;
  try {
    const row = await db
      .prepare("SELECT country, source FROM membership_billing_country WHERE user_id = ?")
      .bind(userId)
      .first<{ country: unknown; source: unknown }>();
    // Producer shape only: the writer stores exact uppercase
    // alpha-2. A lowercase/padded/expanding stored value is a
    // polluted row (old writer, hand edit), not a country to
    // silently repair into a cheaper region.
    // Own-face: the stored row was read bare, country/source
    // each more than once — prototype-inherited fields
    // impersonated a stored row nobody wrote, and a flipping
    // getter passed the alpha-2 gate with one country and
    // returned another (cheaper region / lone surrogate)
    // into the quote. Read own-enumerable data descriptors
    // exactly once; inherited/hidden/accessor fields read
    // absent, getters never called. price stays null.
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const own = (key: string): unknown => {
      const desc = Object.getOwnPropertyDescriptor(row, key);
      return desc?.enumerable && "value" in desc ? desc.value : undefined;
    };
    const country = own("country");
    const source = own("source");
    if (typeof country !== "string" || !/^[A-Z]{2}$/.test(country)) return null;
    if (source !== "profile" && source !== "payment") return null;
    return { billing_country: country, source, price: null, sellable: 0, purchasable: false };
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
): Promise<{ billing_country: string; source: BillingCountrySource; applied: boolean; price: null; sellable: 0; purchasable: false }> {
  const normalized = normalizeBillingCountry(country);
  if (!normalized) throw new Error("bad_billing_country");
  if (source !== "profile" && source !== "payment") throw new Error("bad_billing_country_source");
  if (!validUserId(userId)) throw new Error("bad_billing_country_user");
  // Producer clock only: NaN/Infinity/far-future updated_at
  // would poison every later freshness read of the row.
  if (!Number.isSafeInteger(now) || now <= 0 || now > Date.now() + 60_000) {
    throw new Error("bad_billing_country_time");
  }
  await db.prepare(BILLING_COUNTRY_DDL).run();
  // Atomic precedence: the WHERE guard is evaluated by the
  // database against the row as it stands at write time. The
  // old check-then-upsert raced — a payment-verified row
  // landing between the read and the write was overwritten by
  // the profile self-report it exists to outrank.
  await db
    .prepare(
      "INSERT INTO membership_billing_country (user_id, country, source, updated_at) VALUES (?, ?, ?, ?) " +
        "ON CONFLICT(user_id) DO UPDATE SET country = excluded.country, source = excluded.source, updated_at = excluded.updated_at " +
        "WHERE membership_billing_country.source <> 'payment' OR excluded.source = 'payment'",
    )
    .bind(userId, normalized, source, now)
    .run();
  const stored = await getBillingCountry(db, userId);
  if (stored && stored.billing_country === normalized && stored.source === source) {
    return { billing_country: normalized, source, applied: true, price: null, sellable: 0, purchasable: false };
  }
  if (stored) return { ...stored, applied: false };
  return { billing_country: normalized, source, applied: false, price: null, sellable: 0, purchasable: false };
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

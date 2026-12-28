// Stored flexible pricing config (灵活定价持久层, 掌舵人
// 2026-12-23 16:16 价格灵活设置 + 16:30 改数值不发版):
// one D1 row holds the whole pricing config JSON + audit chain,
// mirroring the tier numeric config store. The pricing core
// (adminSetPrice/quoteFlexiblePrice) existed with no persistence
// at all — an admin-set price had nowhere to land, so "改数值
// 不发版" held only in memory. Absent row = core defaults
// (price=null everywhere, sellable=0). A corrupt row never
// falls back to defaults silently — consumers get config=null
// and fail closed with no invented prices; the admin path must
// refuse to overwrite it. Setting a price never opens payment:
// purchasable stays false until the reserved opening decision.
import {
  defaultFlexiblePricing,
  parseAuditTime,
  validateFlexiblePricingConfig,
  type FlexiblePricingConfig,
} from "./flexible-pricing-core";

type FlexiblePricingDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<{ meta?: { changes?: number } }>;
    };
    first<T>(): Promise<T | null>;
  };
};

/**
 * Raw stored config, or null only when no row exists (never
 * set). A present-but-corrupt row throws: config_json holding
 * the JSON literal null, SQL NULL, a non-string, or a JSON
 * scalar/array must never parse/coerce to null and be read as
 * "never set" — that silently fell back to price=null defaults
 * on every consumer and let the admin path overwrite the
 * corrupt evidence. Fail closed instead.
 */
export async function loadStoredFlexiblePricing(
  db: FlexiblePricingDb,
): Promise<FlexiblePricingConfig | null> {
  const row = await db
    .prepare(
      `SELECT config_json, version, updated_at FROM membership_flexible_pricing WHERE id = 1 LIMIT 1`,
    )
    .first<{ config_json: unknown; version: unknown; updated_at: unknown }>();
  if (!row) return null;
  // Producer bound (same road as the tier-switch store): the
  // pricing body is four tiers x four terms of bounded numbers
  // and each audit entry is bounded (actor/reason <=500 chars,
  // one price field), so even a long admin history stays far
  // under this cap. A larger stored string was not written by
  // the save path — refuse before parsing it whole on every
  // consumer face that reads this row.
  if (
    typeof row.config_json !== "string" ||
    !row.config_json ||
    row.config_json.length > 4 * 1024 * 1024
  ) {
    throw new Error("flexible_pricing_stored_invalid");
  }
  // Broken JSON syntax is the same corrupt row as every other
  // shape failure: uniform stored-invalid error, never a raw
  // SyntaxError the admin path cannot tell from a read outage.
  let parsed: unknown;
  try {
    parsed = JSON.parse(row.config_json);
  } catch {
    throw new Error("flexible_pricing_stored_invalid");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("flexible_pricing_stored_invalid");
  }
  // Canonical form: saveStoredFlexiblePricing is the sole writer
  // and stores JSON.stringify(config). Anything else — duplicate
  // keys (parse keeps the last, raw evidence ambiguous),
  // pretty-printing, unicode-escape or exponent spellings — was
  // not written by the save path; fail closed instead of serving
  // prices whose stored spelling disagrees with them.
  if (JSON.stringify(parsed) !== row.config_json) {
    throw new Error("flexible_pricing_stored_invalid");
  }
  // Row integrity: the version column is what the save race
  // guard conditions on, the JSON version is what quotes pin
  // (quote_config_version) — if they disagree (tamper/drift/
  // partial write) the row is corrupt. Fail closed, never
  // serve either number.
  if (
    !Number.isSafeInteger(row.version) ||
    (row.version as number) < 0 ||
    row.version !== (parsed as FlexiblePricingConfig).version
  ) {
    throw new Error("flexible_pricing_stored_invalid");
  }
  // Row integrity, time side: updated_at is stamped at save and
  // must agree with the audit it stores — corrupt, backdated
  // before the last audit entry, or far-future stamps mean the
  // row was tampered with or half-written. Fail closed. The
  // audit stamp parses through the pricing core's strict
  // parser, never Date.parse leniency.
  const audit = (parsed as FlexiblePricingConfig).audit;
  const lastAuditMs = Array.isArray(audit) && audit.length
    ? parseAuditTime(audit[audit.length - 1]?.at)
    : null;
  if (
    !Number.isSafeInteger(row.updated_at) ||
    (row.updated_at as number) < Date.UTC(2020, 0, 1) ||
    (row.updated_at as number) > Date.now() + 5 * 60 * 1000 ||
    (lastAuditMs !== null &&
      (!Number.isFinite(lastAuditMs) || (row.updated_at as number) < lastAuditMs))
  ) {
    throw new Error("flexible_pricing_stored_invalid");
  }
  // Semantic integrity: shape/canonical/version/time checks
  // above still let a hand-edited row through — sellable
  // flipped to 1, a price silently set with no audit entry.
  // Direct consumers each had to re-validate or trust the
  // cast; the store is the one choke point, so fail closed
  // here with the same stored-invalid error every corrupt
  // shape gets. Prices stay unserved, sellable stays 0.
  if (!validateFlexiblePricingConfig(parsed as FlexiblePricingConfig).ok) {
    throw new Error("flexible_pricing_stored_invalid");
  }
  return parsed as FlexiblePricingConfig;
}

/**
 * Version-conditional save: two admins cannot silently
 * overwrite each other (the pricing core's audit chain runs
 * first; this is the storage-layer race guard).
 */
export async function saveStoredFlexiblePricing(
  db: FlexiblePricingDb,
  config: FlexiblePricingConfig,
  expectedVersion: number = config.version - 1,
): Promise<void> {
  // Storage-layer gate: an invalid config (silent price edit,
  // broken audit replay, sellable flipped) must never be
  // persisted — once stored, every quote fails closed and the
  // admin path refuses to overwrite it, locking the prices.
  if (!validateFlexiblePricingConfig(config).ok) {
    throw new Error("flexible_pricing_invalid");
  }
  // The expected version is the version the admin read: a safe
  // integer below the new version. Anything else (equal/ahead/
  // negative/fractional) can never be a legit read — on a first
  // insert the WHERE guard does not run, so it would silently
  // save past the race check.
  if (
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 0 ||
    expectedVersion >= config.version
  ) {
    throw new Error("flexible_pricing_version_race");
  }
  const res = await db
    .prepare(
      `INSERT INTO membership_flexible_pricing (id, config_json, version, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         config_json = excluded.config_json,
         version = excluded.version,
         updated_at = excluded.updated_at
       WHERE membership_flexible_pricing.version = ?`,
    )
    .bind(
      JSON.stringify(config),
      config.version,
      // Stamp no earlier than the last audit entry: an admin
      // clock inside the future tolerance would otherwise store
      // a row that fails its own load integrity check.
      Math.max(
        Date.now(),
        config.audit.length
          ? parseAuditTime(config.audit[config.audit.length - 1].at)
          : 0,
      ),
      expectedVersion,
    )
    .run();
  if ((res.meta?.changes ?? 0) === 0) {
    throw new Error("flexible_pricing_version_race");
  }
}

export interface ResolvedFlexiblePricing {
  /** Null only when the stored row is corrupt/invalid. */
  config: FlexiblePricingConfig | null;
  source: "stored" | "default" | "invalid";
}

/** Consumer-face resolution: stored > defaults, corrupt = null. */
export async function resolveFlexiblePricing(
  db: FlexiblePricingDb,
): Promise<ResolvedFlexiblePricing> {
  let stored: FlexiblePricingConfig | null;
  try {
    stored = await loadStoredFlexiblePricing(db);
  } catch {
    return { config: null, source: "invalid" };
  }
  if (stored === null) return { config: defaultFlexiblePricing(), source: "default" };
  if (!validateFlexiblePricingConfig(stored).ok) return { config: null, source: "invalid" };
  return { config: stored, source: "stored" };
}

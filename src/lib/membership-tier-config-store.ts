// Stored tier numeric config (数值配置持久层): one D1 row holds
// the whole config JSON + audit, written by the admin route and
// read by every consumer face (tier_config / package page) so an
// admin retune takes effect with no new release (掌舵人
// 2026-12-23 16:29 所有档次的数值都不要写死 / 16:30 改数值
// 不发版). Absent row = core defaults. A corrupt row never
// falls back to defaults silently — consumers get config=null
// and fail closed with no invented values; the admin route
// refuses to overwrite it. Setting values never opens payment:
// price=null, sellable=0.
import {
  defaultTierConfig,
  validateTierConfig,
  type TierConfig,
} from "./membership-tier-config-core";

type TierConfigDb = {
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
 * "never set" — that silently fell back to defaults on every
 * consumer face and let the admin route overwrite the corrupt
 * evidence. Fail closed instead.
 */
export async function loadStoredTierConfig(
  db: TierConfigDb,
): Promise<TierConfig | null> {
  const row = await db
    .prepare(
      `SELECT config_json, version, updated_at FROM membership_tier_config WHERE id = 1 LIMIT 1`,
    )
    .first<{ config_json: unknown; version: unknown; updated_at: unknown }>();
  if (!row) return null;
  // Producer bound (same road as the tier-switch store): the
  // config body is four tiers of bounded numbers and each audit
  // entry is bounded (actor/reason <=500 chars, one numeric
  // field), so even a long admin history stays far under this
  // cap. A larger stored string was not written by the save
  // path — refuse before parsing it whole on every consumer
  // face that reads this row.
  if (
    typeof row.config_json !== "string" ||
    !row.config_json ||
    row.config_json.length > 4 * 1024 * 1024
  ) {
    throw new Error("tier_config_stored_invalid");
  }
  // Broken JSON syntax is the same corrupt row as every other
  // shape failure: uniform stored-invalid error, never a raw
  // SyntaxError the admin route cannot tell from a read outage.
  let parsed: unknown;
  try {
    parsed = JSON.parse(row.config_json);
  } catch {
    throw new Error("tier_config_stored_invalid");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("tier_config_stored_invalid");
  }
  // Canonical form: saveStoredTierConfig is the sole writer and
  // stores JSON.stringify(config). Anything else — duplicate
  // keys (parse keeps the last, raw evidence ambiguous),
  // pretty-printing, unicode-escape or exponent spellings —
  // was not written by the save path; fail closed instead of
  // serving values whose stored spelling disagrees with them.
  if (JSON.stringify(parsed) !== row.config_json) {
    throw new Error("tier_config_stored_invalid");
  }
  // Row integrity: the version column is what the save race
  // guard conditions on, the JSON version is what consumers
  // read — if they disagree (tamper/drift/partial write) the
  // row is corrupt. Fail closed, never serve either number.
  if (
    !Number.isSafeInteger(row.version) ||
    (row.version as number) < 0 ||
    row.version !== (parsed as TierConfig).version
  ) {
    throw new Error("tier_config_stored_invalid");
  }
  // Row integrity, time side: updated_at is stamped at save and
  // must agree with the audit it stores — corrupt, backdated
  // before the last audit entry, or far-future stamps mean the
  // row was tampered with or half-written. Fail closed.
  const audit = (parsed as TierConfig).audit;
  const lastAuditMs = Array.isArray(audit) && audit.length
    ? Date.parse(audit[audit.length - 1]?.at as string)
    : null;
  if (
    !Number.isSafeInteger(row.updated_at) ||
    (row.updated_at as number) < Date.UTC(2020, 0, 1) ||
    (row.updated_at as number) > Date.now() + 5 * 60 * 1000 ||
    (lastAuditMs !== null &&
      (!Number.isFinite(lastAuditMs) || (row.updated_at as number) < lastAuditMs))
  ) {
    throw new Error("tier_config_stored_invalid");
  }
  // Semantic integrity: shape/canonical/version/time checks
  // above still let a hand-edited row through — sellable
  // flipped to 1, a tier value silently edited with no audit
  // entry, broken superset monotonicity. Direct consumers
  // (catalogue/contract/admin loadConfig) each had to
  // re-validate or trust the cast; the store is the one
  // choke point, so fail closed here with the same
  // stored-invalid error every corrupt shape gets.
  if (!validateTierConfig(parsed as TierConfig).ok) {
    throw new Error("tier_config_stored_invalid");
  }
  return parsed as TierConfig;
}

/**
 * Version-conditional save: two admins cannot silently overwrite
 * each other (the admin core's expected_version check runs
 * first; this is the storage-layer race guard).
 */
export async function saveStoredTierConfig(
  db: TierConfigDb,
  config: TierConfig,
  expectedVersion: number = config.version - 1,
): Promise<void> {
  // Storage-layer gate: an invalid config (silent edit, broken
  // audit replay, sellable flipped) must never be persisted —
  // once stored, every consumer fails closed and the admin
  // route refuses to overwrite it, locking the values.
  if (!validateTierConfig(config).ok) {
    throw new Error("tier_config_invalid");
  }
  // The expected version is the version the admin read: a safe
  // integer below the new version (a batch may jump several).
  // Anything else (equal/ahead/negative/fractional) can never
  // be a legit read — on a first insert the WHERE guard does
  // not run, so it would silently save past the race check.
  if (
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 0 ||
    expectedVersion >= config.version
  ) {
    throw new Error("tier_config_version_race");
  }
  // A batch bumps version once per change, so the guard must
  // condition on the version the admin read, not version - 1:
  // the old guard made every multi-change batch on an existing
  // row fail to save (数值配置批量保存版本).
  const res = await db
    .prepare(
      `INSERT INTO membership_tier_config (id, config_json, version, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         config_json = excluded.config_json,
         version = excluded.version,
         updated_at = excluded.updated_at
       WHERE membership_tier_config.version = ?`,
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
          ? Date.parse(config.audit[config.audit.length - 1].at)
          : 0,
      ),
      expectedVersion,
    )
    .run();
  if ((res.meta?.changes ?? 0) === 0) {
    throw new Error("tier_config_version_race");
  }
}

export interface ResolvedTierConfig {
  /** Null only when the stored row is corrupt/invalid. */
  config: TierConfig | null;
  source: "stored" | "default" | "invalid";
}

/** Consumer-face resolution: stored > defaults, corrupt = null. */
export async function resolveTierConfig(
  db: TierConfigDb,
): Promise<ResolvedTierConfig> {
  let stored: TierConfig | null;
  try {
    stored = await loadStoredTierConfig(db);
  } catch {
    return { config: null, source: "invalid" };
  }
  if (stored === null) return { config: defaultTierConfig(), source: "default" };
  if (!validateTierConfig(stored).ok) return { config: null, source: "invalid" };
  return { config: stored, source: "stored" };
}

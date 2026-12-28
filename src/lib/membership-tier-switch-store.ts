// Stored tier switch config: one D1 row, same road as the
// tier numeric config store. Absent row = catalogue defaults.
// A corrupt row throws (never silent fallback, never
// overwritten by the admin face). Save is version-conditional.
import {
  defaultTierSwitchConfig,
  validateTierSwitchConfig,
  type TierSwitchConfig,
} from "./membership-tier-switch-core";

type TierSwitchDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<{ meta?: { changes?: number } }>;
    };
    first<T>(): Promise<T | null>;
  };
};

export async function loadStoredTierSwitchConfig(
  db: TierSwitchDb,
): Promise<TierSwitchConfig | null> {
  const row = await db
    .prepare(
      `SELECT config_json, version, updated_at FROM membership_tier_switch_config WHERE id = 1 LIMIT 1`,
    )
    .first<{ config_json: unknown; version: unknown; updated_at: unknown }>();
  if (!row) return null;
  // Producer bound: tiers are <=64 short names per tier and each
  // audit entry is bounded (actor/reason <=500 chars, switch
  // lists <=64 names), so even a long admin history stays far
  // under this cap. A larger stored string was not written by
  // the save path — refuse before parsing it whole.
  if (typeof row.config_json !== "string" || !row.config_json ||
      row.config_json.length > 4 * 1024 * 1024) {
    throw new Error("tier_switch_stored_invalid");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(row.config_json);
  } catch {
    throw new Error("tier_switch_stored_invalid");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
      JSON.stringify(parsed) !== row.config_json ||
      !Number.isSafeInteger(row.version) ||
      row.version !== (parsed as TierSwitchConfig).version ||
      !validateTierSwitchConfig(parsed as TierSwitchConfig).ok) {
    throw new Error("tier_switch_stored_invalid");
  }
  // Row integrity, time side (same road as the tier numeric and
  // flexible pricing stores): save stamps updated_at =
  // max(now, last audit at). A corrupt, pre-epoch, far-future,
  // or backdated-before-its-own-audit stamp means the row was
  // tampered with or half-written — fail closed, never serve
  // switches under a stamp the save path could not have made.
  const audit = (parsed as TierSwitchConfig).audit;
  const lastAuditMs = audit.length
    ? Date.parse(audit[audit.length - 1].at)
    : null;
  if (!Number.isSafeInteger(row.updated_at) ||
      (row.updated_at as number) < Date.UTC(2020, 0, 1) ||
      (row.updated_at as number) > Date.now() + 5 * 60 * 1000 ||
      (lastAuditMs !== null &&
        (!Number.isFinite(lastAuditMs) ||
          (row.updated_at as number) < lastAuditMs))) {
    throw new Error("tier_switch_stored_invalid");
  }
  return parsed as TierSwitchConfig;
}

export async function saveStoredTierSwitchConfig(
  db: TierSwitchDb,
  config: TierSwitchConfig,
  expectedVersion: number,
): Promise<void> {
  if (!validateTierSwitchConfig(config).ok) {
    throw new Error("tier_switch_invalid");
  }
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 ||
      expectedVersion >= config.version) {
    throw new Error("tier_switch_version_race");
  }
  const res = await db
    .prepare(
      `INSERT INTO membership_tier_switch_config (id, config_json, version, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         config_json = excluded.config_json,
         version = excluded.version,
         updated_at = excluded.updated_at
       WHERE membership_tier_switch_config.version = ?`,
    )
    .bind(
      JSON.stringify(config),
      config.version,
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
    throw new Error("tier_switch_version_race");
  }
}

/** Consumer resolution: stored > defaults, corrupt throws. */
export async function resolveTierSwitchConfig(
  db: TierSwitchDb,
): Promise<TierSwitchConfig> {
  return (await loadStoredTierSwitchConfig(db)) ?? defaultTierSwitchConfig();
}

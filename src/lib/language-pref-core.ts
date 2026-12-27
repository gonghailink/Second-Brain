// Cockpit user-level language preference core — 用户级语言存储
// (驾驶舱图纸 2026-12-27: 语言按钮十二语言, 用户级存储一人一行
// 换设备不丢, 语言基础功能不设会员开关). Replaces the shared
// deployment-level UI_LANGUAGE config row (admin-only PATCH, last
// writer wins for everyone) with one row per user, same road as
// sound_prefs/chart_prefs. Additive: old code never reads it,
// rollback is a no-op. No row = follow team default/local, never
// a guessed language. Only the twelve blueprint codes persist;
// garbage refuses before any D1 write.
export const LANGUAGE_PREF_CODES = [
  "en", "zh", "ja", "ko", "de", "fr",
  "es", "it", "pt", "nl", "sv", "pl",
] as const;
export type LanguagePrefCode = (typeof LANGUAGE_PREF_CODES)[number];
const CODES = new Set<string>(LANGUAGE_PREF_CODES);

export const LANGUAGE_PREFS_DDL =
  "CREATE TABLE IF NOT EXISTS language_prefs (user_id TEXT PRIMARY KEY, " +
  "ui_language TEXT NOT NULL CHECK (ui_language IN " +
  "('en','zh','ja','ko','de','fr','es','it','pt','nl','sv','pl')), " +
  "updated_at INTEGER NOT NULL)";

interface PrefDb {
  prepare(sql: string): {
    bind(...b: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
    run(): Promise<unknown>;
  };
}

export function isLanguagePrefCode(v: unknown): v is LanguagePrefCode {
  return typeof v === "string" && CODES.has(v);
}

/** Read own row. Missing table/row or a stored value outside the
 *  twelve codes reads as null (follow default), never a guess. */
export async function getLanguagePref(
  db: PrefDb,
  userId: string,
): Promise<LanguagePrefCode | null> {
  try {
    const row = await db
      .prepare("SELECT ui_language FROM language_prefs WHERE user_id = ?")
      .bind(userId)
      .first<{ ui_language: unknown }>();
    return isLanguagePrefCode(row?.ui_language) ? row.ui_language : null;
  } catch {
    return null;
  }
}

/** Persist caller's own row only. Table skeleton ensured on the
 *  write path only, so reads stay read-only. */
export async function setLanguagePref(
  db: PrefDb,
  userId: string,
  code: unknown,
  now: number = Date.now(),
): Promise<{ ui_language: LanguagePrefCode }> {
  if (!isLanguagePrefCode(code)) throw new Error("bad_language_pref");
  await db.prepare(LANGUAGE_PREFS_DDL).run();
  await db
    .prepare(
      "INSERT INTO language_prefs (user_id, ui_language, updated_at) VALUES (?, ?, ?) " +
        "ON CONFLICT(user_id) DO UPDATE SET ui_language = excluded.ui_language, updated_at = excluded.updated_at",
    )
    .bind(userId, code, now)
    .run();
  return { ui_language: code };
}

/** Reset: delete own row, back to following the team default. */
export async function clearLanguagePref(
  db: PrefDb,
  userId: string,
): Promise<{ ui_language: null }> {
  try {
    await db
      .prepare("DELETE FROM language_prefs WHERE user_id = ?")
      .bind(userId)
      .run();
  } catch {
    /* pre-migration table absent = already following default */
  }
  return { ui_language: null };
}

/** Resolution order: own row > team default > en. */
export function resolveLanguagePref(
  own: unknown,
  teamDefault: unknown,
): LanguagePrefCode {
  if (isLanguagePrefCode(own)) return own;
  if (isLanguagePrefCode(teamDefault)) return teamDefault;
  return "en";
}

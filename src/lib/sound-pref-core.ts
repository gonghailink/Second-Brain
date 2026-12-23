// Cockpit operation-sound preference core — 操作音效偏好服务端记忆
// (驾驶舱图纸 2026-12-16/17 操作音效+状态透明; 偏好服务端记忆同
// 线图 chart_prefs 路子). sound_prefs is additive (old code never
// reads it, rollback is a no-op), one row per user, user-layer
// isolated by user_id primary key. Default OFF: no row = no sound,
// never surprise noise. Only a strict boolean persists; garbage
// refuses before any D1 write.
export const SOUND_PREFS_DDL =
  "CREATE TABLE IF NOT EXISTS sound_prefs (user_id TEXT PRIMARY KEY, sound_enabled INTEGER NOT NULL, updated_at INTEGER NOT NULL)";

interface PrefDb {
  prepare(sql: string): {
    bind(...b: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
    run(): Promise<unknown>;
  };
}

/** Read the stored preference. A missing table (pre-migration brain)
 *  or a non-0/1 stored value reads as OFF, never as sound-on. */
export async function getSoundPref(
  db: PrefDb,
  userId: string,
): Promise<boolean> {
  try {
    const row = await db
      .prepare("SELECT sound_enabled FROM sound_prefs WHERE user_id = ?")
      .bind(userId)
      .first<{ sound_enabled: unknown }>();
    return row?.sound_enabled === 1;
  } catch {
    return false;
  }
}

/** Persist the caller's own preference. The table skeleton is ensured
 *  here on the write path only, so reads stay read-only. */
export async function setSoundPref(
  db: PrefDb,
  userId: string,
  enabled: unknown,
  now: number = Date.now(),
): Promise<{ sound_enabled: boolean }> {
  if (typeof enabled !== "boolean") throw new Error("bad_sound_pref");
  await db.prepare(SOUND_PREFS_DDL).run();
  await db
    .prepare(
      "INSERT INTO sound_prefs (user_id, sound_enabled, updated_at) VALUES (?, ?, ?) " +
        "ON CONFLICT(user_id) DO UPDATE SET sound_enabled = excluded.sound_enabled, updated_at = excluded.updated_at",
    )
    .bind(userId, enabled ? 1 : 0, now)
    .run();
  return { sound_enabled: enabled };
}

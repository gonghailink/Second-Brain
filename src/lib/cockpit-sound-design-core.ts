// Cockpit sound design system （声音设计面 2026-12-23):
// luxury cockpit needs designed sound, not four crude beeps.
// One synthesized cue catalog (no external audio files, zero
// licence risk) across operation / ritual / notify, each cue
// a short tone envelope. Master switch OFF by default (no
// surprise noise, autoplay policy), volume 0-100 with capped
// gain, per-category toggles. Settings persist own-row in
// sound_prefs (additive columns, old code ignores them);
// corrupt stored values read as OFF, never as sound-on.
// price=null, purchasable=false, sellable=0 on every
// production face return (plan + set success/failure).

export type SoundCategory = "operation" | "ritual" | "notify";

export interface SoundTone { freq: number; ms: number; gain: number }
export interface SoundCue {
  key: string; category: SoundCategory; label_zh: string;
  tones: SoundTone[];
}

const t = (freq: number, ms: number, gain = 0.06): SoundTone =>
  ({ freq, ms, gain });

export const SOUND_CUES: SoundCue[] = [
  { key: "click", category: "operation", label_zh: "点击",
    tones: [t(660, 40, 0.04)] },
  { key: "toggle_on", category: "operation", label_zh: "开关开",
    tones: [t(523, 60), t(784, 80)] },
  { key: "toggle_off", category: "operation", label_zh: "开关关",
    tones: [t(784, 60), t(523, 80)] },
  { key: "success", category: "operation", label_zh: "成功",
    tones: [t(660, 70), t(990, 90)] },
  { key: "error", category: "operation", label_zh: "失败",
    tones: [t(220, 140, 0.07)] },
  { key: "opening", category: "ritual", label_zh: "开舱仪式",
    tones: [t(262, 160), t(392, 160), t(523, 200), t(784, 320, 0.08)] },
  { key: "lightup_switch", category: "ritual", label_zh: "开关点亮",
    tones: [t(880, 90), t(1175, 140)] },
  { key: "lightup_tier", category: "ritual", label_zh: "升档点亮",
    tones: [t(523, 110), t(659, 110), t(784, 110), t(1047, 260, 0.08)] },
  { key: "complete", category: "ritual", label_zh: "任务完成",
    tones: [t(784, 80), t(988, 80), t(1319, 160)] },
  { key: "notify", category: "notify", label_zh: "通知",
    tones: [t(880, 70), t(880, 70)] },
  { key: "message", category: "notify", label_zh: "新消息",
    tones: [t(1047, 60, 0.05), t(1319, 90, 0.05)] },
  { key: "alert", category: "notify", label_zh: "警报",
    tones: [t(440, 120, 0.08), t(440, 120, 0.08), t(440, 180, 0.08)] },
];

export const SOUND_CATEGORIES: SoundCategory[] =
  ["operation", "ritual", "notify"];
export const SOUND_MAX_GAIN = 0.12;

export interface SoundSettings {
  enabled: boolean;
  volume: number;
  categories: Record<SoundCategory, boolean>;
}

export function defaultSoundSettings(): SoundSettings {
  return {
    enabled: false, volume: 40,
    categories: { operation: true, ritual: true, notify: true },
  };
}

export function decideSoundSettings(input: unknown):
  | { ok: true; settings: SoundSettings }
  | { ok: false; reason: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, reason: "invalid_sound_settings" };
  }
  // Own-enumerable snapshot, read once: prototype-inherited
  // enabled/volume/categories used to impersonate settings nobody
  // declared (sound ON by inheritance), flipping getters were
  // judged as one set and saved as another, and hidden/symbol
  // ghost keys were swallowed. Only own enumerable data
  // descriptors count; accessors are never invoked.
  const own = (obj: object, key: string): { present: boolean; value?: unknown } => {
    const d = Object.getOwnPropertyDescriptor(obj, key);
    if (!d || !d.enumerable || !("value" in d)) return { present: false };
    return { present: true, value: d.value };
  };
  const ghostKeys = (obj: object, allowed: string[]): boolean =>
    Reflect.ownKeys(obj).some((k) => {
      if (typeof k !== "string" || !allowed.includes(k)) return true;
      const d = Object.getOwnPropertyDescriptor(obj, k);
      return !d?.enumerable;
    });
  // Whitelist face: smuggled fields (role/price/…) are refused,
  // not ignored — settings are exactly enabled/volume/categories.
  if (ghostKeys(input, ["enabled", "volume", "categories"])) {
    return { ok: false, reason: "invalid_sound_settings" };
  }
  const enabled = own(input, "enabled");
  if (!enabled.present || typeof enabled.value !== "boolean") {
    return { ok: false, reason: "invalid_sound_enabled" };
  }
  const volume = own(input, "volume");
  if (!volume.present || typeof volume.value !== "number" ||
      !Number.isInteger(volume.value) ||
      volume.value < 0 || volume.value > 100) {
    return { ok: false, reason: "invalid_sound_volume" };
  }
  // Absent categories = defaults; an explicit null/scalar is a
  // corrupt shape the producer never writes, not defaults — the
  // old `?? {}` read stored categories "null" as all-true ON.
  const catsDesc = Object.getOwnPropertyDescriptor(input, "categories");
  if (catsDesc && !("value" in catsDesc)) {
    return { ok: false, reason: "invalid_sound_categories" };
  }
  const catsIn = own(input, "categories");
  const cats = catsIn.present ? catsIn.value : {};
  if (!cats || typeof cats !== "object" || Array.isArray(cats) ||
      ghostKeys(cats, SOUND_CATEGORIES)) {
    return { ok: false, reason: "invalid_sound_categories" };
  }
  const categories = { ...defaultSoundSettings().categories };
  for (const k of SOUND_CATEGORIES) {
    const desc = Object.getOwnPropertyDescriptor(cats, k);
    if (desc && !("value" in desc)) {
      return { ok: false, reason: "invalid_sound_categories" };
    }
    const v = own(cats, k);
    if (!v.present) continue;
    if (typeof v.value !== "boolean") {
      return { ok: false, reason: "invalid_sound_categories" };
    }
    categories[k] = v.value;
  }
  return { ok: true, settings: {
    enabled: enabled.value, volume: volume.value, categories } };
}

export function cueAllowed(
  settings: SoundSettings, cueKey: unknown,
): boolean {
  // Runtime settings may be polluted (body-sound opts pass through
  // unchecked): missing categories used to throw TypeError and
  // crash the face; unverifiable settings are silent, never sound.
  if (!settings || settings.enabled !== true ||
      typeof settings.volume !== "number" ||
      !Number.isFinite(settings.volume) || settings.volume <= 0) {
    return false;
  }
  const cue = SOUND_CUES.find((c) => c.key === cueKey);
  return !!cue && !!settings.categories &&
    typeof settings.categories === "object" &&
    settings.categories[cue.category] === true;
}

export function planSoundDesignFace(settings: SoundSettings) {
  // Rebuild producer shape: a polluted settings object (extra
  // fields, NaN volume, missing categories) is never echoed raw.
  const parsed = decideSoundSettings(settings);
  return {
    ok: true as const,
    settings: parsed.ok ? parsed.settings : defaultSoundSettings(),
    categories: SOUND_CATEGORIES,
    cues: SOUND_CUES,
    max_gain: SOUND_MAX_GAIN,
    default_off: true,
    price: null, purchasable: false as const, sellable: 0 as const,
  };
}

interface SoundDb {
  prepare(sql: string): {
    bind(...b: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
    run(): Promise<unknown>;
  };
}

async function ensureSoundTable(db: SoundDb): Promise<void> {
  await db.prepare(
    "CREATE TABLE IF NOT EXISTS sound_prefs (user_id TEXT PRIMARY KEY, " +
    "sound_enabled INTEGER NOT NULL, updated_at INTEGER NOT NULL)",
  ).run();
  for (const col of ["volume INTEGER", "categories TEXT"]) {
    try {
      await db.prepare(
        `ALTER TABLE sound_prefs ADD COLUMN ${col}`).run();
    } catch { /* column already there */ }
  }
}

export async function getSoundDesign(
  db: SoundDb, userId: string,
): Promise<SoundSettings> {
  try {
    const row = await db.prepare(
      "SELECT sound_enabled, volume, categories FROM sound_prefs " +
      "WHERE user_id = ?",
    ).bind(userId).first<{
      sound_enabled: unknown; volume: unknown; categories: unknown;
    }>();
    if (!row) return defaultSoundSettings();
    // Producer-shape rebuild (header contract: corrupt stored
    // values read as OFF). Legacy additive columns may be null
    // (volume 40 / categories defaults); anything else the writer
    // never writes is corrupt: string volume used to read ON at
    // 40, non-string categories ON all-true, and the categories
    // JSON.parse was unbounded (100k whitespace padding parsed
    // fine and kept sound on). Writer emits ~61 chars of JSON.
    if (row.sound_enabled !== 0 && row.sound_enabled !== 1) {
      return defaultSoundSettings();
    }
    if (row.volume !== null && typeof row.volume !== "number") {
      return defaultSoundSettings();
    }
    if (row.categories !== null &&
        (typeof row.categories !== "string" ||
         row.categories.length > 1024)) {
      return defaultSoundSettings();
    }
    const parsed = decideSoundSettings({
      enabled: row.sound_enabled === 1,
      volume: row.volume === null ? 40 : row.volume,
      categories: row.categories === null
        ? {} : JSON.parse(row.categories as string),
    });
    if (!parsed.ok) return defaultSoundSettings();
    return parsed.settings;
  } catch {
    return defaultSoundSettings();
  }
}

export async function setSoundDesign(
  db: SoundDb, userId: string, input: unknown,
  now: number = Date.now(),
) {
  const gate = decideSoundSettings(input);
  if (!gate.ok) {
    return { ...gate, price: null,
      purchasable: false as const, sellable: 0 as const };
  }
  await ensureSoundTable(db);
  const s = gate.settings;
  await db.prepare(
    "INSERT INTO sound_prefs (user_id, sound_enabled, volume, " +
    "categories, updated_at) VALUES (?, ?, ?, ?, ?) " +
    "ON CONFLICT(user_id) DO UPDATE SET " +
    "sound_enabled = excluded.sound_enabled, " +
    "volume = excluded.volume, categories = excluded.categories, " +
    "updated_at = excluded.updated_at",
  ).bind(userId, s.enabled ? 1 : 0, s.volume,
    JSON.stringify(s.categories),
    Number.isFinite(now) && now > 0 ? Math.floor(now) : Date.now()).run();
  return { ok: true as const, settings: s, price: null,
    purchasable: false as const, sellable: 0 as const };
}

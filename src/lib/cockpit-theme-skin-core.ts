// Cockpit theme skins (主题皮肤面 2026-12-23, LIUDI113
// luxury batch): three luxury skins — 深空黑金 / 星云紫 /
// 极光青 — unlock through the advanced membership switch
// `theme_skins` (default off; admin superset). The default
// 深空青 skin is basic and always selectable, so a lapsed
// member falls back honestly instead of being locked out of
// the cockpit. Selection persists in the admin_events ledger
// (theme_skin_selected, latest wins, own rows only); the
// face derives current skin from that ledger single source
// and never fabricates an unlock. Palettes are CSS variable
// tokens the client applies verbatim; tampered payloads are
// rejected client-side. price=null, purchasable=false.

import { hasLoneSurrogate } from "../text/chunk";

export const THEME_SKINS_FEATURE = "theme_skins";
export const DEFAULT_SKIN_KEY = "deep_space_cyan";

export interface ThemeSkin {
  key: string;
  name_zh: string;
  luxury: boolean;
  vars: Record<string, string>;
}

export const THEME_SKINS: ThemeSkin[] = [
  {
    key: DEFAULT_SKIN_KEY, name_zh: "深空青", luxury: false,
    vars: {
      "--cockpit-bg": "#05070f", "--cockpit-surface": "#0b1226",
      "--cockpit-accent": "#22d3ee", "--cockpit-accent-2": "#7dd3fc",
      "--cockpit-text": "#e2e8f0", "--cockpit-border": "#164e63",
      "--cockpit-glow": "rgba(34,211,238,0.12)",
    },
  },
  {
    key: "deep_space_black_gold", name_zh: "深空黑金", luxury: true,
    vars: {
      "--cockpit-bg": "#070503", "--cockpit-surface": "#14100a",
      "--cockpit-accent": "#fbbf24", "--cockpit-accent-2": "#f59e0b",
      "--cockpit-text": "#fef3c7", "--cockpit-border": "#92400e",
      "--cockpit-glow": "rgba(251,191,36,0.14)",
    },
  },
  {
    key: "nebula_purple", name_zh: "星云紫", luxury: true,
    vars: {
      "--cockpit-bg": "#0a0618", "--cockpit-surface": "#17102e",
      "--cockpit-accent": "#a78bfa", "--cockpit-accent-2": "#e879f9",
      "--cockpit-text": "#ede9fe", "--cockpit-border": "#5b21b6",
      "--cockpit-glow": "rgba(167,139,250,0.14)",
    },
  },
  {
    key: "aurora_cyan", name_zh: "极光青", luxury: true,
    vars: {
      "--cockpit-bg": "#02120e", "--cockpit-surface": "#06231c",
      "--cockpit-accent": "#34d399", "--cockpit-accent-2": "#22d3ee",
      "--cockpit-text": "#d1fae5", "--cockpit-border": "#065f46",
      "--cockpit-glow": "rgba(52,211,153,0.14)",
    },
  },
];
// Body layer （入本体）: the single-face control room and its
// hologram canvases read --holo-* tokens, not --cockpit-*.
// Each skin therefore also carries a body palette mapping its
// accent/surface/bg onto the holo tokens, single source from
// the same vars, so 黑金/星云紫/极光青 actually recolor the
// main face instead of only the buried demo section.
export function skinBodyVars(skin: ThemeSkin): Record<string, string> {
  const v = skin.vars;
  return {
    "--holo-cyan": v["--cockpit-accent"],
    "--holo-cyan-soft": v["--cockpit-accent-2"],
    "--holo-cyan-pale": v["--cockpit-accent-2"],
    "--holo-navy": v["--cockpit-surface"],
    "--holo-void": v["--cockpit-bg"],
    "--holo-deep": v["--cockpit-bg"],
    "--holo-teal-dark": v["--cockpit-border"],
    "--holo-slate-pale": v["--cockpit-text"],
    "--holo-mist-text": v["--cockpit-text"],
  };
}
export const THEME_BODY_MOUNT_ID = "cockpit-control-room";

const SKIN_BY_KEY: Record<string, ThemeSkin> = Object.fromEntries(
  THEME_SKINS.map((s) => [s.key, s]));

type Verdict = { allowed?: unknown; reason?: unknown } | null | undefined;

// Own-face reads: only an own enumerable data field counts.
// An inherited allowed:true / role:"admin" must not
// impersonate an unlock or the admin superset, a hidden or
// accessor field reads absent, and a getter is never called
// (a flipping getter would give each gate a different value).
function ownField(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function verdictAllowed(verdict: Verdict): boolean {
  return ownField(verdict, "allowed") === true;
}

export function decideThemeSkinSelect(
  verdict: Verdict, skinKey: unknown, isAdmin: boolean,
) {
  if (typeof skinKey !== "string" || !Object.hasOwn(SKIN_BY_KEY, skinKey)) {
    return {
      ok: false as const, reason: "unknown_theme_skin",
      price: null, purchasable: false, sellable: 0 as const,
    };
  }
  const skin = SKIN_BY_KEY[skinKey];
  if (skin.luxury && isAdmin !== true && !verdictAllowed(verdict)) {
    return {
      ok: false as const, reason: "theme_skin_locked",
      skin: skin.key, skin_zh: skin.name_zh,
      price: null, purchasable: false, sellable: 0 as const,
    };
  }
  return {
    ok: true as const, skin: skin.key, skin_zh: skin.name_zh,
    luxury: skin.luxury, vars: skin.vars,
    price: null, purchasable: false, sellable: 0 as const,
  };
}

type FaceDb = {
  prepare(sql: string): {
    bind(...args: unknown[]): {
      all<T>(): Promise<{ results?: T[] }>;
    };
  };
};

export async function planThemeSkinFace(
  db: FaceDb,
  session: { userId: string; role: string },
  verdict: Verdict,
  targetUserId?: string,
) {
  const ownUserId = ownField(session, "userId");
  const sessionUserId = typeof ownUserId === "string" &&
    ownUserId.length > 0 && ownUserId.length <= 256 &&
    !hasLoneSurrogate(ownUserId) ? ownUserId : null;
  const accountId = targetUserId || sessionUserId;
  if (!sessionUserId || accountId !== sessionUserId) {
    return {
      ok: false as const, reason: "cannot_read_other_user",
      price: null, purchasable: false, sellable: 0 as const,
    };
  }
  const isAdmin = ownField(session, "role") === "admin";
  const unlocked = isAdmin || verdictAllowed(verdict);
  const verdictReason = ownField(verdict, "reason");
  const nowMs = Date.now();
  const rows = (
    await db.prepare(
      // SQL window first: future/text-time polluted rows top
      // ORDER BY created_at DESC in SQLite type order and 50
      // of them would eat the whole LIMIT window, hiding the
      // true latest selection behind the JS rebuild below.
      `SELECT payload, created_at FROM admin_events
        WHERE event = 'theme_skin_selected' AND actor_id = ?
          AND created_at > 0 AND created_at <= ?
          AND length(payload) BETWEEN 1 AND 16384
        ORDER BY created_at DESC, rowid DESC LIMIT 50`,
    ).bind(accountId, nowMs + 60000)
      .all<{ payload: string; created_at: number }>()
  ).results ?? [];
  let selected = DEFAULT_SKIN_KEY;
  for (const row of rows) {
    // Stored rows rebuild to producer shape: a polluted row
    // (null/oversized payload, prototype skin key, future
    // timestamp topping the ledger forever) never selects.
    if (typeof row.payload !== "string" || row.payload.length > 16384) continue;
    if (!Number.isFinite(row.created_at) || row.created_at <= 0 ||
        row.created_at > nowMs + 60000) continue;
    let p: unknown;
    try { p = JSON.parse(row.payload); } catch { continue; }
    if (!p || typeof p !== "object" || Array.isArray(p)) continue;
    const skin = (p as Record<string, unknown>).skin;
    if (typeof skin === "string" && Object.hasOwn(SKIN_BY_KEY, skin)) {
      selected = skin;
      break;
    }
  }
  // Honest fallback: a luxury selection whose unlock lapsed
  // renders as the default skin, named, never silently kept.
  const selectedSkin = SKIN_BY_KEY[selected];
  const fellBack = selectedSkin.luxury && !unlocked;
  const current = fellBack ? SKIN_BY_KEY[DEFAULT_SKIN_KEY] : selectedSkin;
  return {
    ok: true as const,
    account_id: accountId,
    feature: THEME_SKINS_FEATURE,
    luxury_unlocked: unlocked,
    unlock_reason: isAdmin
      ? "admin_superset_no_membership_gate"
      : unlocked ? "advanced_entitlement"
      : typeof verdictReason === "string" &&
          verdictReason.length <= 256 &&
          !hasLoneSurrogate(verdictReason)
        ? verdictReason : "switch_off",
    current_skin: current.key,
    current_skin_zh: current.name_zh,
    selected_skin: selected,
    fell_back_to_default: fellBack,
    skins: THEME_SKINS.map((s) => ({
      key: s.key, name_zh: s.name_zh, luxury: s.luxury,
      locked: s.luxury && !unlocked,
      is_current: s.key === current.key,
      vars: s.vars,
      body_vars: skinBodyVars(s),
    })),
    body: {
      mount_id: THEME_BODY_MOUNT_ID,
      mode: "single_face",
      skin: current.key,
      vars: skinBodyVars(current),
    },
    skin_count: THEME_SKINS.length,
    luxury_count: THEME_SKINS.filter((s) => s.luxury).length,
    summary_zh: unlocked
      ? `主题皮肤已解锁：当前${current.name_zh}，三款奢侈皮肤任选`
      : `当前${current.name_zh}；深空黑金/星云紫/极光青为高级皮肤，开通会员解锁`,
    price: null,
    purchasable: false,
    sellable: 0 as const,
  };
}

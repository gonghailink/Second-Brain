// Backup certificate-4 alert dedup core (CMD20261223077 ruling,
// CMD20261224032 dual-ledger switch: code+test into repo).
// The mounted local runner (12:00 primary + 18:00 recheck,
// Asia/Shanghai) previously kept this logic only in
// ~/hooks/scripts/backup-missing-day-alert-runner.mjs; this core
// is the same判定面 in-repo so it is tested and versioned.
// Thresholds are the ruled ones, unchanged: staleDays >= 1
// alerts, missing span counted through today, latest pack
// under 100000 bytes alerts on size, and a repeat run with the
// same dedup key is suppressed instead of re-alerting.
// Certificate-4 flip still needs today's 12:00/18:00 dedup
// evidence plus a commander letterRef; this core only judges
// evidence shape, it never flips the certificate itself.
// price stays null, nothing here sends, deletes or decrypts.

export interface BackupPack {
  date: string; // YYYY-MM-DD
  bytes: number;
}

export interface BackupAlertEvaluation {
  alerts: string[];
  missing: string[];
  staleDays: number | null;
  latest: string | null;
  key: string;
}

export interface BackupAlertDedupState {
  lastKey: string | null;
  runs: number;
  suppressed: number;
}

const DAY_MS = 86400000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const BACKUP_ALERT_MIN_PACK_BYTES = 100000;
export const BACKUP_ALERT_STALE_DAYS = 1;

function toDay(s: string): number {
  if (!DATE_RE.test(s)) throw new Error("bad_backup_date");
  const t = Date.parse(s + "T00:00:00Z");
  if (!Number.isFinite(t)) throw new Error("bad_backup_date");
  // Reject overflow dates Date.parse normalises (2026-02-31).
  if (new Date(t).toISOString().slice(0, 10) !== s)
    throw new Error("bad_backup_date");
  return t / DAY_MS;
}

function toStr(d: number): string {
  return new Date(d * DAY_MS).toISOString().slice(0, 10);
}

export function evaluateBackupAlert(
  packs: BackupPack[],
  today: string,
): BackupAlertEvaluation {
  toDay(today);
  if (!Array.isArray(packs)) throw new Error("bad_backup_packs");
  for (const p of packs) {
    toDay(p?.date as string);
    if (typeof p?.bytes !== "number" || !Number.isFinite(p.bytes) || p.bytes < 0)
      throw new Error("bad_backup_pack_bytes");
  }
  if (!packs.length) {
    const alerts = ["no-packs"];
    return { alerts, missing: [], staleDays: null, latest: null, key: `${today}|${alerts.join(",")}|` };
  }
  const dates = new Set(packs.map((p) => p.date));
  const sorted = [...dates].sort();
  const latest = sorted[sorted.length - 1];
  const staleDays = toDay(today) - toDay(latest);
  const alerts: string[] = [];
  if (staleDays >= BACKUP_ALERT_STALE_DAYS) alerts.push("stale");
  const missing: string[] = [];
  for (let d = toDay(sorted[0]); d <= toDay(today); d++)
    if (!dates.has(toStr(d))) missing.push(toStr(d));
  if (missing.length) alerts.push("missing-recent");
  const latestPack = packs.filter((p) => p.date === latest).at(-1);
  if (latestPack && latestPack.bytes < BACKUP_ALERT_MIN_PACK_BYTES)
    alerts.push("size");
  return {
    alerts,
    missing,
    staleDays,
    latest,
    key: `${today}|${alerts.join(",")}|${missing.join(",")}`,
  };
}

export function decideBackupAlertDedup(
  state: BackupAlertDedupState,
  evaluation: BackupAlertEvaluation,
) {
  if (
    !state ||
    typeof state.runs !== "number" ||
    typeof state.suppressed !== "number" ||
    state.runs < 0 ||
    state.suppressed < 0
  )
    throw new Error("bad_backup_dedup_state");
  const suppressed =
    state.lastKey === evaluation.key && evaluation.alerts.length > 0;
  return {
    suppressed,
    should_alert: evaluation.alerts.length > 0 && !suppressed,
    next_state: {
      lastKey: evaluation.key,
      runs: state.runs + 1,
      suppressed: state.suppressed + (suppressed ? 1 : 0),
    } satisfies BackupAlertDedupState,
    price: null,
  };
}

export interface BackupAlertRunEvidence {
  today: string;
  slot: "12:00" | "18:00";
  key: string;
  suppressed: boolean;
}

// Certificate-4 flip evidence shape (CMD20261223077): the same
// day must have both the 12:00 primary and 18:00 recheck runs,
// and the recheck must either be same-key suppressed (dedup
// held) or carry a different named key (a genuinely new alert
// state, not a silent repeat). Anything else is not evidence.
// flip_ready only means the evidence shape is complete; the
// flip itself still requires a commander letterRef.
export function evaluateCert4FlipEvidence(runs: BackupAlertRunEvidence[]) {
  if (!Array.isArray(runs)) throw new Error("bad_backup_run_evidence");
  for (const r of runs) {
    toDay(r?.today as string);
    if (r?.slot !== "12:00" && r?.slot !== "18:00")
      throw new Error("bad_backup_run_slot");
    if (typeof r?.key !== "string" || !r.key)
      throw new Error("bad_backup_run_key");
    if (typeof r?.suppressed !== "boolean")
      throw new Error("bad_backup_run_suppressed");
  }
  const byDay = new Map<string, BackupAlertRunEvidence[]>();
  for (const r of runs) {
    const list = byDay.get(r.today) ?? [];
    list.push(r);
    byDay.set(r.today, list);
  }
  for (const [today, list] of [...byDay.entries()].sort()) {
    const primary = list.find((r) => r.slot === "12:00");
    const recheck = list.find((r) => r.slot === "18:00");
    if (!primary || !recheck) continue;
    const dedupHeld = recheck.key === primary.key && recheck.suppressed;
    const newNamedState = recheck.key !== primary.key && !recheck.suppressed;
    if (dedupHeld || newNamedState) {
      return {
        flip_ready: true as const,
        today,
        basis: dedupHeld ? ("same_key_suppressed" as const) : ("new_named_key" as const),
        requires_commander_letter_ref: true as const,
        certificate_flipped: false as const,
        price: null,
      };
    }
  }
  return {
    flip_ready: false as const,
    today: null,
    basis: null,
    requires_commander_letter_ref: true as const,
    certificate_flipped: false as const,
    price: null,
  };
}

// Strict flag validation (2026-12-24): evidence/decision records
// must carry flags with exact names and exact types. Homoglyph
// keys (Cyrillic т/ԁ, Greek lookalikes, zero-width, fullwidth)
// that fold to a known flag are rejected, never silently ignored,
// so a forged "accepteԁ": true cannot slip past a flag scan.
// Strict types: boolean flags must be real booleans (0/"false"
// fail), price and judgment must be exactly null.
const STRICT_BOOL_FLAGS = new Set([
  "accepted",
  "suppressed",
  "should_alert",
  "flip_ready",
  "certificate_flipped",
  "requires_commander_letter_ref",
  "sent",
  "pushed",
  "presented",
  "card_popped",
]);
const STRICT_NULL_FLAGS = new Set(["price", "judgment"]);
const HOMOGLYPH_FOLD: Record<string, string> = {
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x",
  "у": "y", "і": "i", "ј": "j", "т": "t", "ԁ": "d", "к": "k",
  "м": "m", "н": "h", "в": "b", "α": "a", "ο": "o", "ρ": "p",
  "τ": "t", "ν": "v", "ι": "i",
};

function foldFlagKey(key: string): string {
  return key
    .normalize("NFKC")
    .replace(/[​‌‍﻿]/g, "")
    .split("")
    .map((ch) => HOMOGLYPH_FOLD[ch] ?? ch)
    .join("");
}

export function assertStrictBackupFlags(input: unknown, depth = 0): void {
  if (depth > 32) throw new Error("bad_backup_flags_depth");
  if (Array.isArray(input)) {
    for (const item of input) assertStrictBackupFlags(item, depth + 1);
    return;
  }
  if (!input || typeof input !== "object") {
    if (depth === 0) throw new Error("bad_backup_flags_shape");
    return;
  }
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null)
    throw new Error("bad_backup_flags_shape");
  for (const [key, value] of Object.entries(input)) {
    const folded = foldFlagKey(key);
    const isFlag = STRICT_BOOL_FLAGS.has(folded) || STRICT_NULL_FLAGS.has(folded);
    if (isFlag && folded !== key)
      throw new Error("bad_backup_homoglyph_flag");
    if (STRICT_BOOL_FLAGS.has(key) && typeof value !== "boolean")
      throw new Error("bad_backup_flag_type");
    if (STRICT_NULL_FLAGS.has(key) && value !== null)
      throw new Error("bad_backup_flag_type");
    assertStrictBackupFlags(value, depth + 1);
  }
}

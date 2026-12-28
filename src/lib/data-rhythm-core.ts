// Data rhythm check per-source interval (器官线, 2026-12-23):
// rhythm_acceptance merges uniform freshness (36h/7d) with daily
// cadence coverage, so a monthly source running exactly on rhythm
// fails both rulers, while freshness_check alone cannot see bursts.
// This face judges BOTH freshness and rhythm against each source's
// own expected interval over a 90-day window: expected active days
// = window/interval, longest gap (edges included) vs interval.
// Pass only fresh AND steady; mismatches named. Basis honestly
// entry_day_proxy (no collector run-log table). Read-only;
// ignition commander order only; sellable=0.
import { evaluateDataFreshness } from "./data-freshness-core";

export const DATA_RHYTHM_WINDOW_DAYS = 90;
const DAY_MS = 86400_000;
const MAX_ROWS = 4096;
const MAX_ACTIVE_AT = 4096;
const ROW_KEYS = [
  "source",
  "entries",
  "latest_at",
  "active_at",
  "expected_interval_days",
] as const;

export type DataRhythmRow = {
  source: string;
  entries: number;
  latest_at: number | null;
  active_at: number[];
  expected_interval_days: number;
};

// Rows arrive from a stored/DB face: read every field and active
// timestamp once from own-enumerable data descriptors. Inherited
// fields cannot impersonate a producer row, accessors are refused
// without being called, and hidden/symbol/ghost keys or polluted
// arrays refuse the whole input instead of changing between the
// freshness validation and rhythm calculation.
function snapshotArray(raw: unknown, max: number): unknown[] {
  const bad = (): never => {
    throw new Error("bad_data_rhythm_input");
  };
  if (!Array.isArray(raw) || raw.length > max)
    throw new Error("bad_data_rhythm_input");
  const keys = Reflect.ownKeys(raw);
  if (keys.length !== raw.length + 1) bad();
  const out: unknown[] = [];
  for (const k of keys) {
    if (k === "length") continue;
    if (typeof k !== "string" || !/^(0|[1-9]\d*)$/.test(k)) bad();
    const idx = Number(k);
    if (idx >= raw.length) bad();
    const d = Object.getOwnPropertyDescriptor(raw, k);
    if (!d || !d.enumerable || !("value" in d))
      throw new Error("bad_data_rhythm_input");
    out[idx] = d.value;
  }
  if (out.length !== raw.length) bad();
  return out;
}

function snapshotRow(raw: unknown, nowMs: number): DataRhythmRow {
  const bad = (): never => {
    throw new Error("bad_data_rhythm_input");
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("bad_data_rhythm_input");
  if (Reflect.ownKeys(raw as object).length !== ROW_KEYS.length) bad();
  const out: Record<string, unknown> = {};
  for (const k of ROW_KEYS) {
    const d = Object.getOwnPropertyDescriptor(raw as object, k);
    if (!d || !d.enumerable || !("value" in d))
      throw new Error("bad_data_rhythm_input");
    out[k] = d.value;
  }
  const activeAt = snapshotArray(out.active_at, MAX_ACTIVE_AT);
  for (const t of activeAt) {
    if (typeof t !== "number" || !Number.isFinite(t) || t < 0 || t > nowMs)
      bad();
  }
  return { ...out, active_at: activeAt } as DataRhythmRow;
}

export function evaluateDataRhythm(
  sources: DataRhythmRow[],
  nowMs: number,
  windowDays: number = DATA_RHYTHM_WINDOW_DAYS,
) {
  if (
    !Number.isFinite(nowMs) ||
    nowMs <= 0 ||
    !Number.isInteger(windowDays) ||
    windowDays < 7 ||
    windowDays > 366
  )
    throw new Error("bad_data_rhythm_input");
  const snapshot = snapshotArray(sources, MAX_ROWS).map((raw) =>
    snapshotRow(raw, nowMs),
  );
  // Freshness sub-evaluator validates source/entries/latest/interval
  // (incl. duplicates and future latest) and throws on garbage.
  const fresh = evaluateDataFreshness(
    snapshot.map((s) => ({
      source: s.source,
      entries: s.entries,
      latest_at: s.latest_at,
      expected_interval_days: s.expected_interval_days,
    })),
    nowMs,
  );
  const todayIdx = Math.floor(nowMs / DAY_MS);
  const firstIdx = todayIdx - windowDays + 1;
  const counts = { pass: 0, degraded: 0, fail: 0 };
  const mismatches: { source: string; kind: string }[] = [];
  const rows = snapshot.map((s, i) => {
    const f = fresh.sources[i];
    const active = [
      ...new Set(
        s.active_at
          .map((t) => Math.floor(t / DAY_MS))
          .filter((idx) => idx >= firstIdx && idx <= todayIdx),
      ),
    ].sort((a, b) => a - b);
    const expected = Math.max(
      1,
      Math.floor(windowDays / s.expected_interval_days),
    );
    let longestGap: number | null = null;
    if (active.length) {
      longestGap = Math.max(active[0] - firstIdx, todayIdx - active[active.length - 1]);
      for (let k = 1; k < active.length; k++)
        longestGap = Math.max(longestGap, active[k] - active[k - 1]);
    }
    const coverageRatio = active.length / expected;
    const gapRatio =
      longestGap === null ? null : longestGap / s.expected_interval_days;
    let rhythm: "steady" | "degraded" | "not_steady" | "no_data";
    if (f.state === "no_data" || active.length === 0) rhythm = "no_data";
    else if (coverageRatio >= 0.8 && gapRatio !== null && gapRatio <= 1.5)
      rhythm = "steady";
    else if (coverageRatio >= 0.5 && gapRatio !== null && gapRatio <= 3)
      rhythm = "degraded";
    else rhythm = "not_steady";
    let combined: keyof typeof counts;
    if (f.state === "fresh" && rhythm === "steady") combined = "pass";
    else if (
      f.state === "overdue" ||
      f.state === "no_data" ||
      rhythm === "not_steady" ||
      rhythm === "no_data"
    )
      combined = "fail";
    else combined = "degraded";
    counts[combined]++;
    if (f.state === "fresh" && rhythm !== "steady")
      mismatches.push({ source: s.source, kind: "fresh_but_bursty" });
    if (rhythm === "steady" && f.state !== "fresh")
      mismatches.push({ source: s.source, kind: "rhythmic_but_stale" });
    return {
      source: s.source,
      entries: s.entries,
      expected_interval_days: s.expected_interval_days,
      freshness: f.state,
      age_ratio: f.age_ratio,
      rhythm,
      combined,
      active_days: active.length,
      expected_active_days: expected,
      coverage_ratio: Math.round(coverageRatio * 1000) / 1000,
      longest_gap_days: longestGap,
      gap_ratio: gapRatio === null ? null : Math.round(gapRatio * 1000) / 1000,
    };
  });
  const verdict =
    rows.length === 0
      ? "no_sources"
      : counts.fail > 0
        ? "not_steady"
        : counts.degraded > 0
          ? "degraded"
          : "steady";
  return {
    ok: true as const,
    verdict,
    acceptance: verdict === "steady" ? ("pass" as const) : ("fail" as const),
    counts,
    mismatches,
    attention: rows.filter((r) => r.combined === "fail").map((r) => r.source),
    sources: rows,
    source_count: rows.length,
    total_entries: fresh.total_entries,
    window_days: windowDays,
    basis: "entry_day_proxy" as const,
    thresholds: {
      steady: "coverage_ratio>=0.8 gap_ratio<=1.5",
      degraded: "coverage_ratio>=0.5 gap_ratio<=3",
    },
    checked_at: nowMs,
    ignition: "commander_order_only" as const,
    sellable: 0 as const,
  };
}

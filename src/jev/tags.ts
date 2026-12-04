// Fork patch #5 (D7, Jev in-brain gate): the verdict tags the Jev pass writes.
//
// A judged entry carries two worker-owned tags:
//   jev:pass | jev:review | jev:reject   — the band, lower-case like every tag
//   jev:score-<pct>                      — the trust score as an integer percent
// The namespace is registered in RESERVED_TAG_PREFIXES (src/tags/system.ts), so
// caller writes can neither forge nor strip a verdict; only this pass (and a
// later re-judgement) changes them. The full verdict — breakdown, hard gate,
// reasons — lives in the entry_events audit row (event `jev_verdict`), not in
// tags: tags are the searchable headline, the event is the record.

export const JEV_TAG_PREFIX = "jev:";

export type JevVerdict = "pass" | "review" | "reject";

export const JEV_VERDICTS: readonly JevVerdict[] = ["pass", "review", "reject"];

const VERDICT_TAG = (v: JevVerdict) => `${JEV_TAG_PREFIX}${v}`;
const SCORE_TAG_RE = /^jev:score-(\d{1,3})$/;
const SCORE_VALUE_RE = /^score-(\d{1,3})$/;

/**
 * True when the part after `jev:` is a value this pass itself writes — a
 * verdict band or a score percent. The reserved-tag contract's format check
 * (isRecognizedReservedTagFormat, src/tags/system.ts) uses this so a
 * pre-existing user tag that merely shares the prefix stays an ordinary tag,
 * exactly like `quarantine:2020`.
 */
export function isJevTagValue(value: string): boolean {
  if ((JEV_VERDICTS as readonly string[]).includes(value)) return true;
  const m = SCORE_VALUE_RE.exec(value);
  return m !== null && Number(m[1]) <= 100;
}

/** The verdict band an entry already carries, or null when unjudged. */
export function jevVerdictOf(tags: readonly string[]): JevVerdict | null {
  for (const t of tags) {
    const s = t.trim().toLowerCase();
    if (s === VERDICT_TAG("pass")) return "pass";
    if (s === VERDICT_TAG("review")) return "review";
    if (s === VERDICT_TAG("reject")) return "reject";
  }
  return null;
}

/** The recorded score percent (0-100), or null when no score tag is present. */
export function jevScoreOf(tags: readonly string[]): number | null {
  for (const t of tags) {
    const m = SCORE_TAG_RE.exec(t.trim().toLowerCase());
    if (m) return Number(m[1]);
  }
  return null;
}

function isJevTag(t: string): boolean {
  const s = t.trim().toLowerCase();
  return s.startsWith(JEV_TAG_PREFIX);
}

/** Tags with any earlier Jev verdict replaced by this one. Pure. */
export function withJevVerdict(tags: readonly string[], verdict: JevVerdict, score: number): string[] {
  const pct = Math.max(0, Math.min(100, Math.round(score * 100)));
  return [...tags.filter(t => !isJevTag(t)), VERDICT_TAG(verdict), `${JEV_TAG_PREFIX}score-${pct}`];
}

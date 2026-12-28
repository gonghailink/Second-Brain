// Moderation sanction + appeal enforcement （封号申诉执法）:
// settled ladder 警告 → 限流/关高级开关 → 冻结只读（数据
// 保留）→ 封号， every level traced and appealable, wrongful
// sanction restorable; severe illegality jumps straight to
// freeze (never straight to ban). Before this there was no
// enforcement action at all — no warning, no rate limit, no
// freeze, no ban, and no appeal path. This core is the pure
// decision; batch10 writes admin_events (moderation_sanction
// / moderation_appeal / moderation_appeal_review) and derives
// current state from that same ledger. Data is retained at
// every level, never deleted here. price=null, sellable=0.

import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";
import { parseStoredPayload } from "./membership-stored-payload-core";

export const MODERATION_LEVELS = [
  "none",
  "warning",
  "rate_limited",
  "frozen_readonly",
  "banned",
] as const;

function levelEffects(level: number) {
  return {
    level,
    level_key: MODERATION_LEVELS[level],
    // L2 closes advanced switches; L3/L4 keep them closed.
    advanced_switches_off: level >= 2,
    rate_limited: level >= 2,
    readonly: level >= 3,
    export_available: level >= 3,
    login_blocked: level >= 4,
    appealable: level >= 1,
    data_retained: true,
    data_deleted: false,
    audit_required: true,
    price: null,
  };
}

function validLevel(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 4;
}

export function decideSanction(input: {
  actorRole?: unknown;
  currentLevel?: unknown;
  requestedLevel?: unknown;
  reason?: unknown;
  severe?: unknown;
}) {
  if (input?.actorRole !== "admin")
    return { ok: false as const, reason: "admin_only" as const, price: null };
  if (!validLevel(input?.currentLevel) || !validLevel(input?.requestedLevel))
    return { ok: false as const, reason: "invalid_level" as const, price: null };
  const reason = typeof input?.reason === "string" ? input.reason.trim() : "";
  if (!reason || hasLoneSurrogate(reason))
    return { ok: false as const, reason: "reason_required" as const, price: null };
  const cur = input.currentLevel;
  const req = input.requestedLevel;
  if (req === cur)
    return { ok: false as const, reason: "level_unchanged" as const, price: null };
  if (req > cur) {
    // Ban is the last rung: freeze first, even when severe.
    if (req === 4 && cur < 3)
      return { ok: false as const, reason: "ban_requires_freeze_first" as const, price: null };
    // Escalation is stepwise; severe illegality may jump
    // straight to freeze (配合合法调查）, nothing higher.
    const severeJump = input?.severe === true && req === 3;
    if (req > cur + 1 && !severeJump)
      return { ok: false as const, reason: "escalation_must_be_stepwise" as const, price: null };
  }
  // Downgrade/restore （误封可恢复）: any lower level, admin only.
  return {
    ok: true as const,
    level_before: cur,
    severe: input?.severe === true,
    sanction_reason: sliceWholeChars(reason, 500),
    restored: req < cur,
    ...levelEffects(req),
  };
}

export function decideAppeal(input: {
  currentLevel?: unknown;
  hasOpenAppeal?: unknown;
  statement?: unknown;
}) {
  if (!validLevel(input?.currentLevel) || input.currentLevel === 0)
    return { ok: false as const, reason: "no_sanction_to_appeal" as const, price: null };
  const statement = typeof input?.statement === "string" ? input.statement.trim() : "";
  if (!statement || hasLoneSurrogate(statement))
    return { ok: false as const, reason: "statement_required" as const, price: null };
  if (input?.hasOpenAppeal === true)
    return { ok: false as const, reason: "appeal_already_open" as const, price: null };
  return {
    ok: true as const,
    state: "open" as const,
    level: input.currentLevel,
    statement: sliceWholeChars(statement, 2000),
    audit_required: true,
    price: null,
  };
}

export function decideAppealReview(input: {
  actorRole?: unknown;
  hasOpenAppeal?: unknown;
  currentLevel?: unknown;
  decision?: unknown;
}) {
  if (input?.actorRole !== "admin")
    return { ok: false as const, reason: "admin_only" as const, price: null };
  if (input?.hasOpenAppeal !== true)
    return { ok: false as const, reason: "no_open_appeal" as const, price: null };
  if (!validLevel(input?.currentLevel))
    return { ok: false as const, reason: "invalid_level" as const, price: null };
  const decision = input?.decision;
  if (decision !== "overturn" && decision !== "reduce" && decision !== "uphold")
    return { ok: false as const, reason: "invalid_decision" as const, price: null };
  const cur = input.currentLevel;
  const after =
    decision === "overturn" ? 0 : decision === "reduce" ? Math.max(0, cur - 1) : cur;
  return {
    ok: true as const,
    decision,
    level_before: cur,
    level_after: after,
    restored: after === 0 && cur > 0,
    state: "closed" as const,
    ...levelEffects(after),
  };
}

// Derive current moderation state from the admin_events
// ledger rows (oldest→newest or any order with created_at).
// Stored rows are rebuilt to producer shape (writeEvent stamps
// Date.now() and JSON.stringify of the decide* result): a
// polluted row (old writer, hand-edited DB) must not move
// enforcement state — a future-dated sanction banned the user
// today, a future review unbanned them, a garbage appeal row
// set has_open_appeal and blocked the real appeal forever, a
// garbage review closed a real appeal, and payloads were
// parsed unbounded on every status read.
export function deriveModerationState(
  rows: Array<{ event?: unknown; payload?: unknown; created_at?: unknown }>,
  nowMs: number = Date.now(),
) {
  const now = Number.isFinite(nowMs) && nowMs > 0 ? nowMs : Date.now();
  const clean = (Array.isArray(rows) ? rows : []).filter((row) => {
    const at = row?.created_at;
    return typeof at === "number" && Number.isFinite(at) && at <= now + 60_000;
  });
  const sorted = clean.sort(
    (a, b) => (a.created_at as number) - (b.created_at as number),
  );
  let level = 0;
  let hasOpenAppeal = false;
  let lastReason: string | null = null;
  for (const row of sorted) {
    const p = parseStoredPayload(row?.payload);
    if (!p) continue;
    if (row?.event === "moderation_sanction" && validLevel(p.level)) {
      level = p.level;
      lastReason = typeof p.sanction_reason === "string"
        ? sliceWholeChars(stripLoneSurrogates(p.sanction_reason), 500) || null
        : null;
    } else if (
      row?.event === "moderation_appeal" &&
      validLevel(p.level) && p.level >= 1 &&
      typeof p.statement === "string" && p.statement.trim() &&
      p.statement.length <= 2000 && !hasLoneSurrogate(p.statement)
    ) {
      hasOpenAppeal = true;
    } else if (
      row?.event === "moderation_appeal_review" &&
      (p.decision === "overturn" || p.decision === "reduce" ||
        p.decision === "uphold") &&
      validLevel(p.level_after)
    ) {
      hasOpenAppeal = false;
      level = p.level_after;
    }
  }
  return { ...levelEffects(level), has_open_appeal: hasOpenAppeal, last_reason: lastReason };
}

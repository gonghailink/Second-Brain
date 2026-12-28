// Fork patch #5 (D7): the Jev gate pass — stage 1 (score & tag) and stage 2
// (hard gate for machine-sourced entries) behind one config switch.
//
//   JEV_GATE_MODE = off     — nothing runs (the pre-patch world)
//                   shadow  — judge and audit only: no tags, no holds
//                   tag     — stage 1: verdict tags + audit, never holds
//                   gate    — stage 2: tags + audit, and a machine-sourced
//                             REJECT is held out of recall (quarantine:jev,
//                             vectors removed) pending a human release
//
// Human entries are NEVER held, in any mode (PLAN.md D7: 人工／掌舵人条目永远
// 只标注、不拦截）. Machine determination is src/jev/machine.ts and defaults
// unknown sources to human. The pass runs on the nightly maintenance
// invocation (no cron of its own — the trigger list is full) and on demand
// via POST /jev/run. Each judgement is one external chat call (~a minute on
// the rule court), so the per-run limit is small on purpose.
//
// Safety rails:
//  - Credential-bearing entries are NEVER sent to the judge (their content
//    would leave for an external model): the key vault and the login-secret
//    records are excluded by id below.
//  - A failed judgement is an audit row and a retry tomorrow, never a guess.
//  - Tag writes are CAS-guarded on (tags, content) like the staleness pass:
//    a verdict about content that changed mid-flight is not committed.

import type { Env } from "../env";
import { resolveConfig, type Config, type JevGateMode } from "../config";
import { auditEventStatement } from "../lib/audit";
import { isHeld, parseStoredTags, withHold } from "../quarantine/tags";
import { deleteEntryVectors, persistPendingVectorDeletes } from "../vectorize/batch";
import { isMachineSource } from "./machine";
import { JEV_CRITERIA_VERSION, type JevJudgment } from "./criteria";
import { makeJevJudge, type JevJudgeFn } from "./judge";
import { jevVerdictOf, withJevVerdict, type JevVerdict } from "./tags";
import { sliceWholeChars } from "../text/chunk";

/** Entries whose content must never leave for an external judge model. */
export const JEV_NEVER_JUDGE_ID_PREFIXES: readonly string[] = [
  "e5dc39ff", // 《密钥库》 — the key vault itself
  "995436c0", // brain web-login password record
  "4328c394", // credential-bearing record (2026-11-28 evolution sweep)
];

const JEV_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;
const JEV_MAX_ATTEMPTS = 3;

export interface JevPassOptions {
  limit?: number;
  mode?: JevGateMode;
  entryIds?: string[];
  judge?: JevJudgeFn;
  now?: number;
}

export interface JevPassResult {
  entryId: string;
  verdict: JevVerdict;
  score: number;
  machine: boolean;
  action: "shadow" | "tagged" | "held";
}

export interface JevPassSummary {
  mode: JevGateMode;
  examined: number;
  judged: number;
  passed: number;
  reviewed: number;
  rejected: number;
  held: number;
  errors: number;
  skipped: number;
  note?: string;
  results: JevPassResult[];
}

interface CandidateRow {
  id: string;
  content: string;
  tags: string;
  source: string;
  actor_id: string;
  vector_ids: string;
  workspace_id: string;
}

// Body135: bare JSON.parse cast read a corrupt/string-form tags column as
// [] -- not held -- so unverifiable content went to the external judge and
// the verdict write overwrote whatever tags (held/canonical) the row had.
// parseStoredTags rebuilds the producer shape; null = held state
// unverifiable, treated exactly like a recognized hold: never judged.
function parseTags(raw: string): string[] | null {
  return parseStoredTags(raw);
}

function neverJudge(id: string): boolean {
  return JEV_NEVER_JUDGE_ID_PREFIXES.some(p => id.startsWith(p));
}

export async function runJevPass(env: Env, opts: JevPassOptions = {}): Promise<JevPassSummary> {
  const cfg: Readonly<Config> = await resolveConfig(env);
  const mode: JevGateMode = opts.mode ?? (cfg.JEV_GATE_MODE as JevGateMode);
  const summary: JevPassSummary = {
    mode, examined: 0, judged: 0, passed: 0, reviewed: 0, rejected: 0,
    held: 0, errors: 0, skipped: 0, results: [],
  };
  if (mode === "off") return summary;
  if (cfg.CHAT_PROVIDER !== "external") {
    summary.note = "jev: rule court unreachable — the external chat provider is not configured";
    console.error(summary.note);
    return summary;
  }

  const now = opts.now ?? Date.now();
  const limit = Math.max(1, Math.min(20, opts.limit ?? cfg.JEV_PASS_LIMIT));

  let rows: CandidateRow[];
  if (opts.entryIds?.length) {
    const placeholders = opts.entryIds.map(() => "?").join(",");
    const res = await env.DB.prepare(
      // scope-exempt: by-id: an admin-named set of entries for an on-demand
      // gate run; the ids themselves are the scope.
      // validity: any: the gate judges the row's text as written, whatever its
      // validity window — a verdict is about the content, not its currency.
      `SELECT id, content, tags, source, actor_id, vector_ids, workspace_id FROM entries WHERE id IN (${placeholders})`,
    ).bind(...opts.entryIds).all<CandidateRow>();
    rows = res.results ?? [];
  } else {
    const res = await env.DB.prepare(
      // scope-exempt: whole-corpus: the gate judges new entries in every
      // workspace by design (machine producers write under several
      // workspaces); the per-run limit bounds the cost.
      // validity: any: the gate judges the row's text as written, whatever its
      // validity window — a verdict is about the content, not its currency.
      `SELECT e.id, e.content, e.tags, e.source, e.actor_id, e.vector_ids, e.workspace_id FROM entries e
       WHERE e.created_at >= ?1
         AND NOT EXISTS (
           SELECT 1 FROM entry_events ev
           WHERE ev.entry_id = e.id AND ev.event = 'jev_verdict'
             AND json_extract(ev.payload, '$.final') = 1)
       ORDER BY e.created_at ASC LIMIT ?2`,
    ).bind(now - JEV_WINDOW_MS, limit * 4).all<CandidateRow>();
    rows = res.results ?? [];
    if (rows.length) {
      const attempts = await env.DB.prepare(
        // scope-exempt: by-id: attempt counts for the candidate ids just read.
        `SELECT entry_id, COUNT(*) AS c FROM entry_events
         WHERE event = 'jev_verdict' AND entry_id IN (${rows.map(() => "?").join(",")})
         GROUP BY entry_id`,
      ).bind(...rows.map(r => r.id)).all();
      const attemptRows = (attempts.results ?? []) as unknown as { entry_id: string; c: number }[];
      const attemptCount = new Map<string, number>(attemptRows.map(r => [r.entry_id, r.c]));
      rows = rows.filter(r => (attemptCount.get(r.id) ?? 0) < JEV_MAX_ATTEMPTS);
    }
  }

  const judge = opts.judge ?? makeJevJudge(env, cfg);
  let casDropped = 0;

  for (const row of rows) {
    // The per-run limit prices JUDGE CALLS (the expensive part), including
    // calls whose verdict is later dropped by a CAS conflict.
    if (summary.judged + summary.errors + casDropped >= limit) break;
    summary.examined++;
    const tags = parseTags(row.tags);
    if (neverJudge(row.id) || tags === null || isHeld(tags)) {
      summary.skipped++;
      continue;
    }
    const machine = isMachineSource(row.actor_id, row.source);

    let judgment: JevJudgment;
    try {
      judgment = await judge({ content: row.content, source: row.source, machine });
    } catch (e) {
      summary.errors++;
      await env.DB.batch([auditEventStatement(env, {
        entryId: row.id, actorId: "", event: "jev_verdict",
        payload: {
          final: 0, error: sliceWholeChars(e instanceof Error ? e.message : String(e), 300),
          machine, mode, criteria: JEV_CRITERIA_VERSION, judge: cfg.JEV_MODEL,
        },
      })]);
      continue;
    }
    const hold = mode === "gate" && machine && judgment.verdict === "reject";
    const action: JevPassResult["action"] = mode === "shadow" ? "shadow" : hold ? "held" : "tagged";

    // Counters and the final audit event record COMMITTED verdicts only: a
    // judgement whose write never lands is an attempt, not a verdict.
    let committed = mode === "shadow";
    let committedTags = tags;
    if (mode !== "shadow") {
      // The CAS guard covers tags, content, the vector_ids being replaced
      // and the workspace pin: a verdict commits only against the exact
      // row version that was judged. One retry is allowed when only the
      // tags moved (a judgement takes ~a minute; capture-time classify or
      // a concurrent edit can retag meanwhile) — the verdict is about the
      // content, so a fresh-tags recompute against identical content is
      // the same verdict, committed honestly.
      let base: CandidateRow = row;
      for (let attempt = 0; attempt < 2 && !committed; attempt++) {
        if (attempt === 1) {
          const fresh = await rereadRow(env, row.id);
          const freshTags = fresh ? parseTags(fresh.tags) : null;
          if (!fresh || fresh.content !== row.content || freshTags === null || isHeld(freshTags)) break;
          base = fresh;
        }
        const baseTags = parseTags(base.tags);
        if (baseTags === null) break;
        let nextTags = withJevVerdict(baseTags, judgment.verdict, judgment.score);
        if (hold) nextTags = withHold(nextTags, "jev");
        // versioning: exempt: verdict bookkeeping — the jev_verdict audit event is the version of record; a hold's release runs through undo, which snapshots on release
        const stmt = env.DB.prepare(
          `UPDATE entries SET tags = ?1, vector_ids = ?2 WHERE id = ?3 AND tags = ?4 AND content = ?5 AND vector_ids = ?6 AND workspace_id = ?7`,
        ).bind(
          JSON.stringify(nextTags),
          hold ? "[]" : base.vector_ids,
          base.id, base.tags, base.content, base.vector_ids, base.workspace_id,
        );
        const res = await stmt.run();
        if (res.meta?.changes) {
          committed = true;
          committedTags = baseTags;
          if (hold) {
            summary.held++;
            const vectorIds = parseTags(base.vector_ids) ?? [];
            if (vectorIds.length) {
              const del = await deleteEntryVectors(env, [{ entryId: row.id, vectorIds }]);
              if (!del.done && del.remaining.length) {
                await persistPendingVectorDeletes(env, del.remaining);
              }
            }
          }
        }
      }
      if (!committed) {
        // The row moved under the judgement in a way a verdict must not
        // follow (content changed, or the row was held meanwhile). Leave
        // the attempt on the record as a non-final event — the entry
        // stays a candidate and retries on a later pass, bounded by the
        // attempt cap — and count it as skipped, never as judged.
        await env.DB.batch([auditEventStatement(env, {
          entryId: row.id, actorId: "", event: "jev_verdict",
          payload: {
            final: 0, cas_conflict: true,
            verdict: judgment.verdict, score: judgment.score,
            machine, mode, criteria: JEV_CRITERIA_VERSION, judge: cfg.JEV_MODEL,
          },
        })]);
        summary.skipped++;
        casDropped++;
        continue;
      }
    }
    summary.judged++;
    if (judgment.verdict === "pass") summary.passed++;
    else if (judgment.verdict === "review") summary.reviewed++;
    else summary.rejected++;

    await env.DB.batch([auditEventStatement(env, {
      entryId: row.id, actorId: "", event: "jev_verdict",
      payload: {
        final: 1,
        verdict: judgment.verdict,
        score: judgment.score,
        model_score: judgment.modelScore,
        breakdown: judgment.breakdown,
        hard_gate: judgment.hardGate,
        prediction_issue: judgment.predictionIssue,
        divergence: judgment.divergence,
        reasons: judgment.reasons.slice(0, 5).map(r => sliceWholeChars(r, 300)),
        risks: judgment.risks.slice(0, 5).map(r => sliceWholeChars(r, 300)),
        machine, mode, action,
        criteria: JEV_CRITERIA_VERSION, judge: cfg.JEV_MODEL,
        prior_verdict: jevVerdictOf(committedTags),
      },
    })]);
    summary.results.push({ entryId: row.id, verdict: judgment.verdict, score: judgment.score, machine, action });
  }
  return summary;
}

/** Fresh read of the one row a verdict is being committed against (CAS retry). */
async function rereadRow(env: Env, id: string): Promise<CandidateRow | null> {
  const r = await env.DB.prepare(
    // scope-exempt: by-id: the single row whose commit just missed its CAS guard.
    // validity: any: same reasoning as the candidate reads — the verdict is
    // about the row's text as written, not its currency.
    `SELECT id, content, tags, source, actor_id, vector_ids, workspace_id FROM entries WHERE id = ?1`,
  ).bind(id).first<CandidateRow>();
  return r ?? null;
}

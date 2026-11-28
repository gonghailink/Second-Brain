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
import { isHeld, withHold } from "../quarantine/tags";
import { deleteEntryVectors, persistPendingVectorDeletes } from "../vectorize/batch";
import { isMachineSource } from "./machine";
import { JEV_CRITERIA_VERSION, type JevJudgment } from "./criteria";
import { makeJevJudge, type JevJudgeFn } from "./judge";
import { jevVerdictOf, withJevVerdict, type JevVerdict } from "./tags";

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

function parseTags(raw: string): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter(t => typeof t === "string") : [];
  } catch {
    return [];
  }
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

  for (const row of rows) {
    if (summary.judged + summary.errors >= limit) break;
    summary.examined++;
    const tags = parseTags(row.tags);
    if (neverJudge(row.id) || isHeld(tags)) {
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
          final: 0, error: e instanceof Error ? e.message.slice(0, 300) : String(e).slice(0, 300),
          machine, mode, criteria: JEV_CRITERIA_VERSION, judge: cfg.JEV_MODEL,
        },
      })]);
      continue;
    }
    summary.judged++;
    if (judgment.verdict === "pass") summary.passed++;
    else if (judgment.verdict === "review") summary.reviewed++;
    else summary.rejected++;

    const hold = mode === "gate" && machine && judgment.verdict === "reject";
    const action: JevPassResult["action"] = mode === "shadow" ? "shadow" : hold ? "held" : "tagged";

    if (mode !== "shadow") {
      let nextTags = withJevVerdict(tags, judgment.verdict, judgment.score);
      if (hold) nextTags = withHold(nextTags, "jev");
      // The CAS guard covers tags, content, the vector_ids being replaced
      // and the workspace pin: a verdict commits only against the exact
      // row version that was judged.
      // versioning: exempt: verdict bookkeeping — the jev_verdict audit event is the version of record; a hold's release runs through undo, which snapshots on release
      const stmt = env.DB.prepare(
        `UPDATE entries SET tags = ?1, vector_ids = ?2 WHERE id = ?3 AND tags = ?4 AND content = ?5 AND vector_ids = ?6 AND workspace_id = ?7`,
      ).bind(
        JSON.stringify(nextTags),
        hold ? "[]" : row.vector_ids,
        row.id, row.tags, row.content, row.vector_ids, row.workspace_id,
      );
      const res = await stmt.run();
      if (!res.meta?.changes) {
        // Content or tags moved under the judgement: do not commit a verdict
        // about a version nobody judged. It retries on a later pass.
        summary.skipped++;
        continue;
      }
      if (hold) {
        summary.held++;
        const vectorIds = parseTags(row.vector_ids);
        if (vectorIds.length) {
          const del = await deleteEntryVectors(env, [{ entryId: row.id, vectorIds }]);
          if (!del.done && del.remaining.length) {
            await persistPendingVectorDeletes(env, del.remaining);
          }
        }
      }
    }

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
        reasons: judgment.reasons.slice(0, 5).map(r => r.slice(0, 300)),
        risks: judgment.risks.slice(0, 5).map(r => r.slice(0, 300)),
        machine, mode, action,
        criteria: JEV_CRITERIA_VERSION, judge: cfg.JEV_MODEL,
        prior_verdict: jevVerdictOf(tags),
      },
    })]);
    summary.results.push({ entryId: row.id, verdict: judgment.verdict, score: judgment.score, machine, action });
  }
  return summary;
}

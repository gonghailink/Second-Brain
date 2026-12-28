import type { Env } from "../env";
import { DEFAULTS, type Config } from "../config";
import { CLASSIFY_MAX_TOKENS, LLM_MODEL } from "../constants";
import { chatComplete } from "../lib/ai";
import { sliceWholeChars } from "../text/chunk";
import { withKind, type MemoryKind } from "../memory/kind";
import { hasCapsuleTag } from "../tags/system";
import { getStatus, withStatus } from "../memory/status";
import { parseStoredTags } from "../quarantine/tags";

function normalizeKind(raw: unknown): MemoryKind | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  if (/episod|event|decision|milestone|occurrence/.test(v)) return "episodic";
  if (/semantic|fact|preference|knowledge|belief/.test(v)) return "semantic";
  return null;
}

// Brain140: the classify verdict was a bare JSON.parse read whose range
// check coerced — importance:"5" / true / [5] all passed >=1 && <=5 and
// were returned verbatim (string/boolean/array bound into the numeric
// importance_score column), and 3.5 landed as a fractional score the
// producer never emits. The regex fallback likewise mined "importance":55
// as 5 and 3.5 as 3. Rebuild by producer shape: bounded reply (80-token
// call), importance only a strict integer 1-5, fallback digits not part of
// a longer/decimal number.
export function parseClassification(text: string): { importance: number; canonical: boolean; kind: MemoryKind | null } {
  if (typeof text !== "string" || text.length > 4096) return { importance: 3, canonical: false, kind: null };
  // Brain229: the 4096-char cap left nesting depth unbounded — the object
  // regex excludes braces, but an unknown field can still nest arrays
  // ~2000 deep inside the budget and hand JSON.parse (and the regex
  // fallback mining after it) a depth bomb, though the producer shape is
  // one flat {importance, canonical, kind} object (depth 1). Scan bracket
  // depth outside strings first; over-deep reads as no verdict, never
  // mined by the fallback.
  let depth = 0, inString = false, escaped = false;
  for (const ch of text) {
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "[" || ch === "{") { if (++depth > 8) return { importance: 3, canonical: false, kind: null }; }
    else if (ch === "]" || ch === "}") depth--;
  }
  const obj = text.match(/\{[^{}]*\}/);
  if (obj) {
    try {
      const p = JSON.parse(obj[0]);
      return {
        importance: Number.isInteger(p.importance) && p.importance >= 1 && p.importance <= 5 ? p.importance : 3,
        canonical: p.canonical === true,
        kind: normalizeKind(p.kind),
      };
    } catch { /* fall through */ }
  }
  const imp = text.match(/"importance"\s*:\s*([1-5])(?![0-9.])/);
  const can = text.match(/"canonical"\s*:\s*(true|false)(?![a-zA-Z])/i);
  const knd = text.match(/"kind"\s*:\s*"?([a-zA-Z]+)/);
  return {
    importance: imp ? parseInt(imp[1], 10) : 3,
    canonical: can ? can[1].toLowerCase() === "true" : false,
    kind: knd ? normalizeKind(knd[1]) : null,
  };
}

// v3 classify prompt (2026-11-27 ruling, path ② — see MAINTENANCE_LOG 14:5x).
// Harness (61 items vs the historical Workers AI baseline): imp 89%,
// canonical 93%, strict JSON 100% — at or above the incumbent path on every
// metric except kind, which is not scored against that baseline: the
// baseline's own kind labels are self-inconsistent on automated data briefs
// (ceiling ≈49/61 for any consistent classifier), and v3's 74–77% matches
// the incumbent's agreement with its own historical labels. The {CONTENT}
// slot is filled with content.slice(0, 500), same as the harness.
const CLASSIFY_PROMPT_HEAD = `Classify this memory. Respond with ONLY one JSON object and nothing else — no prose, no markdown, no code fences.
{"importance": <1-5>, "canonical": <true|false>, "kind": "episodic"|"semantic"}
importance: 1=trivial, 3=useful context, 5=critical decision or goal. Default to 3 — most memories are useful context. Use 5 only for a confirmed decision, goal, standing instruction, or a crisis-level signal; 1-2 only for trivial or purely mechanical records.
canonical: true ONLY for a confirmed decision, durable fact, or stated permanent preference that should be authoritative (be conservative; false for anything tentative, one-off, or event-like).
kind: "episodic" for a specific event/decision/milestone that happened at a point in time; "semantic" for a general fact, preference, or piece of knowledge.
Kind decision rules:
- An automated data brief reporting an indicator reading is "episodic" when it reports a genuine real-world anomaly or event — however long or analytical the brief is. It is "semantic" only when its analysis concludes that no real-world event occurred at all: the reading is purely an artifact of a distorted comparison baseline (for example a long-run average pulled up by a later era) — a statistical illusion.
- A summary or digest that distills general insights or principles from many items is "semantic". A summary built on one specific incident is "episodic", even when its lesson is phrased as a general principle.
Examples:
Memory: "指标 fred.UNRATE 时间 2020-04-01 当前值 14.7 偏离度 5.2σ。归因：疫情强制停摆令失业率单月飙升，初请失业金人数创历史纪录，属真实的外生冲击。" -> {"importance": 3, "canonical": false, "kind": "episodic"}
Memory: "指标 fred.GDPC1 时间 1977-01-01 当前值 6527 偏离度 -4.8σ。归因：此非异常——全样本均值含半世纪指数增长，拿它校验 1977 年数值必然得到骤降假象，属基线失真。" -> {"importance": 3, "canonical": false, "kind": "semantic"}
Memory: "消化 1 条。某定时任务因水位只在全量完成时推进，积压超时后永久重试头批，必须改为分批检查点即时推进水位。单一条目。" -> {"importance": 5, "canonical": true, "kind": "episodic"}
Memory: "消化 18 条。危机期政策有效性由财政再分配速度决定，利率工具失效；极端异常信号常源于基线构建逻辑本身，而非市场。多条。" -> {"importance": 3, "canonical": false, "kind": "semantic"}

Memory: `;

export async function classifyEntry(content: string, env: Env, config: Readonly<Config> = DEFAULTS): Promise<{ importance: number; canonical: boolean; kind: MemoryKind | null }> {
  let text: string;
  try {
    text = await chatComplete(env, config, {
      model: config.LLM_MODEL,
      externalModel: config.CHAT_MODEL,
      messages: [{ role: "user", content: CLASSIFY_PROMPT_HEAD + sliceWholeChars(content, 500) }],
      maxTokens: CLASSIFY_MAX_TOKENS,
    });
  } catch {
    return { importance: 0, canonical: false, kind: null };
  }
  return parseClassification(text);
}

/** The write half of classification, shared by both schedulers below. */
async function applyClassification(
  entryId: string,
  env: Env,
  { importance, canonical, kind }: { importance: number; canonical: boolean; kind: MemoryKind | null },
): Promise<void> {
  // versioning: exempt: vector bookkeeping — importance is a ranking signal, not undoable content
  await env.DB.prepare(`UPDATE entries SET importance_score = ? WHERE id = ?`).bind(importance, entryId).run();
  if (!kind && !canonical) return;
  // scope-exempt: by-id: the entry this background pass was queued for
  const row = await env.DB.prepare(`SELECT tags FROM entries WHERE id = ?`).bind(entryId).first() as Record<string, any> | null;
  if (!row) return;
  const readTags: string = row.tags ?? "[]";
  // Body133: bare JSON.parse cast — a corrupt column threw and lost the
  // kind/canonical write, a string-form column ('"work"') impersonated the
  // tag array itself (withKind spread its characters), and lone-surrogate
  // elements were rewritten back verbatim. Rebuild by producer shape;
  // unverifiable tags skip the tag write entirely rather than overwriting
  // a column we could not read (importance above already landed).
  const parsedTags = parseStoredTags(readTags);
  if (parsedTags === null) return;
  let tags: string[] = parsedTags;
  if (kind) tags = withKind(tags, kind);
  if (canonical && getStatus(tags) === null && !hasCapsuleTag(tags)) tags = withStatus(tags, "canonical");
  // versioning: exempt: hygiene (T-0089.10), compare-and-set on the tags read; a miss is skipped, not overwritten
  await env.DB.prepare(`UPDATE entries SET tags = ? WHERE id = ? AND tags = ?`).bind(JSON.stringify(tags), entryId, readTags).run();
}

export function scheduleClassifyAndTag(
  entryId: string,
  content: string,
  env: Env,
  ctx: ExecutionContext,
  config: Readonly<Config> = DEFAULTS,
): void {
  ctx.waitUntil(
    classifyEntry(content, env, config)
      .then(c => applyClassification(entryId, env, c))
      .catch(e => console.error("Classification failed (non-fatal):", e))
  );
}

/**
 * Classify, then infer edges with the kind that classification just produced.
 *
 * One `classifyEntry` call feeding both halves, not two: the kind an edge type
 * needs to gate on is the same kind the tagger writes, and asking twice would
 * add a model call per capture to learn something already known.
 *
 * Inference runs whatever classification did. A failed or unparseable
 * classification degrades to `kind: null`, which costs the capture its typed
 * edge and nothing else — the generic edge is still drawn. Losing the graph
 * write because the classifier was unavailable would be a much worse trade.
 */
export function classifyThenInfer(
  entryId: string,
  content: string,
  env: Env,
  ctx: ExecutionContext,
  config: Readonly<Config>,
  // Return value ignored (only .catch() below reads the promise), so a caller
  // like inferEdgesOnWrite returning a count rather than void still fits.
  infer: (kind: MemoryKind | null) => Promise<unknown>,
): void {
  ctx.waitUntil(
    classifyEntry(content, env, config)
      .then(async c => { await applyClassification(entryId, env, c); return c.kind; })
      .catch(e => { console.error("Classification failed (non-fatal):", e); return null; })
      .then(kind => infer(kind).catch(e => console.error("Edge inference failed (non-fatal):", e)))
  );
}

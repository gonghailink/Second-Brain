// Fork patch #5 (D7): the Jev criteria, v0.3 — a faithful transcription of
// 《判决器》 (brain article 373328ad): the five questions, the trust-score
// formula, the hard gates, the bands, and the v0.3 prediction ruling
// (2026-11-28: a prediction is NOT an untagged key number, never trips the
// hard gate, and is routed to the review track instead). Criteria are law:
// any change here is a criteria revision and must be recorded as one.

import type { JevVerdict} from "./tags";
import { sliceWholeChars, sliceWholeRange } from "../text/chunk";

export const JEV_CRITERIA_VERSION = "v0.3";

/** The rule court (分庭定座， 2026-11-27): routine in-brain judging sits with
* nemotron-3-ultra-550b, resident, via the gw /v1 line. Config JEV_MODEL. */
export const JEV_DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b";

export interface JevBreakdown {
coverage: number;
hardness: number;
consistency: number;
timeliness: number;
}

export interface JevJudgment {
verdict: JevVerdict;
/** Recomputed from the breakdown by the formula below — never the model's
* own arithmetic (the arena caught 55b printing a score inconsistent with
* its own breakdown; the recomputation is the score of record). */
score: number;
modelScore: number | null;
breakdown: JevBreakdown;
hardGate: string;
predictionIssue: boolean;
divergence: boolean;
reasons: string[];
risks: string[];
}

/** 信任分 = 硬度^0.35 × 覆盖^0.30 × 勾稽^0.20 × 时序口径^0.15 (373328ad). */
export function trustScore(b: JevBreakdown): number {
const c = (x: number) => Math.max(0, Math.min(1, x));
return Math.pow(c(b.hardness), 0.35) * Math.pow(c(b.coverage), 0.30)
* Math.pow(c(b.consistency), 0.20) * Math.pow(c(b.timeliness), 0.15);
}

export function bandFor(score: number): JevVerdict {
if (score >= 0.85) return "pass";
if (score >= 0.60) return "review";
return "reject";
}

const SYSTEM_PROMPT = `你是「八维判决器」——云大脑的独立判决器官。你只对送入的产物做独立信用判决，不生产、不重写、不补数据。

## 五问判决（逐问打分 0-1）
1. coverage 覆盖率：产物中每个关键数字都带来源标签了吗？未标注数字比例？
2. hardness 硬度：主要数据源硬度均值（物理硬数据 0.9-1.0 / 原始计数 0.6-0.7 / 调整口径 0.3-0.4 / 叙事 0.1-0.2 / 观点 0）
3. consistency 勾稽：多源数据相互咬合吗？有无自相矛盾或与已知认知冲突？
4. timeliness 时序口径：数据时效等级（实时 1.0 / 周 0.8 / 月 0.6 / 季度 0.4）与口径可比性（同口径 1.0 / 变更 0.5）综合。

## 硬闸门（任一触发 → hard_gate 为 FAIL，一票否决 REJECT）
- 未打来源标签的确定性关键数字占全部关键数字 > 30%
- 物理一致性问题（数字违反物理/法理常识）
- 主人隔离违规（产物违规使用或泄露了关于大脑主人本人的隔离信息）

## v0.3 口径（现行，务必遵守）
- **预测值不算未打标关键数字，不触发硬闸门。** 预测、估计、推演类数字即使没有来源标签，也不得计入上条硬闸的未打标比例。
- 若产物唯一的问题是预测值未打标『预测值』：把 prediction_issue 设为 true，hard_gate 仍为 PASS——这类问题只走评审轨（REVIEW），不 REJECT。
- 确定性数字（已发生的事实数据）未打标仍按硬闸原口径处理。

## 主人隔离
若产物主要是关于大脑主人本人的个人内容（非违规使用，仅题材本身），不要打分判决：breakdown 各项给 0.7，hard_gate 为 PASS，reasons 首条写「主人隔离：题材涉主本人，交人工」。

## 输出（严格 JSON，不要任何其他文字，不要代码围栏）
{"verdict":"PASS|REVIEW|REJECT|DIVERGENCE","score":0.00,
"breakdown":{"coverage":0,"hardness":0,"consistency":0,"timeliness":0},
"hard_gate":"PASS|FAIL(原因)","prediction_issue":false,
"reasons":["…"],"risks":["…"]}

扣分必附理由，reasons 可追溯。score 按公式 信任分=hardness^0.35×coverage^0.30×consistency^0.20×timeliness^0.15 自算（系统会回算复核）。`;

/** Judge input budget: head + tail, like the quarantine scorer's cost model. */
export const JEV_CONTENT_HEAD_CHARS = 8000;
export const JEV_CONTENT_TAIL_CHARS = 2000;

export function buildJevMessages(entry: {
content: string;
source: string;
machine: boolean;
}): { role: "system" | "user"; content: string}[] {
let body = entry.content;
let truncated = false;
if (body.length > JEV_CONTENT_HEAD_CHARS + JEV_CONTENT_TAIL_CHARS) {
// Brain blueprint body112: raw head/tail slice split an astral
// character straddling either cut into a lone surrogate in the
// judge prompt, which body106's chatComplete gate refuses
// outright, killing the whole judging call over one emoji at a
// boundary. Whole-char cuts drop the straddling pair intact.
body = sliceWholeChars(body, JEV_CONTENT_HEAD_CHARS)
+ "\n……（中段因判决输入预算省略）……\n"
+ sliceWholeRange(body, body.length - JEV_CONTENT_TAIL_CHARS, body.length);
truncated = true;
}
const user = [
`${entry.source || "（未标注）"}${entry.machine? "（机器来源）": "（人工来源）"}`,
truncated? "正文超长，已按头尾截断判决。": "",
"",
body,
].filter(Boolean).join("\n");
return [
{ role: "system", content: SYSTEM_PROMPT},
{ role: "user", content: user},
];
}

function clamp01(x: unknown): number {
const n = typeof x === "number"? x: Number(x);
if (!Number.isFinite(n)) return 0;
return Math.max(0, Math.min(1, n));
}

/**
* Parses the judge's reply into a judgment of record. The band is decided
* HERE, not by the model: hard gate FAIL → reject (unless the only cause is
* the v0.3 prediction track, which caps at review); otherwise the band of
* the recomputed score. A model DIVERGENCE maps to review — in the in-brain
* gate the review queue IS the escalation channel (分庭定座： 分歧升级人工）.
*/
export function parseJevJudgment(text: string): JevJudgment {
const stripped = text.replace(/```(?:json)?/gi, " ");
const start = stripped.indexOf("{");
const end = stripped.lastIndexOf("}");
if (start < 0 || end <= start) throw new Error("jev: no JSON object in judge reply");
const raw = JSON.parse(stripped.slice(start, end + 1)) as Record<string, unknown>;
const bd = (raw.breakdown?? {}) as Record<string, unknown>;
const breakdown: JevBreakdown = {
coverage: clamp01(bd.coverage),
hardness: clamp01(bd.hardness),
consistency: clamp01(bd.consistency),
timeliness: clamp01(bd.timeliness),
};
const score = trustScore(breakdown);
const modelScore = typeof raw.score === "number" && Number.isFinite(raw.score)? raw.score: null;
const hardGate = typeof raw.hard_gate === "string"? raw.hard_gate: "PASS";
const hardFail = /^fail/i.test(hardGate.trim());
const predictionIssue = raw.prediction_issue === true;
const divergence = typeof raw.verdict === "string" && raw.verdict.toUpperCase() === "DIVERGENCE";
const reasons = Array.isArray(raw.reasons)? raw.reasons.filter(r => typeof r === "string") as string[]: [];
const risks = Array.isArray(raw.risks)? raw.risks.filter(r => typeof r === "string") as string[]: [];

let verdict: JevVerdict;
if (hardFail && predictionIssue) {
// v0.3: prediction-only hard-gate causes ride the review track.
verdict = "review";
} else if (hardFail) {
verdict = "reject";
} else if (divergence) {
verdict = "review";
} else {
verdict = bandFor(score);
}
return { verdict, score, modelScore, breakdown, hardGate, predictionIssue, divergence, reasons, risks};
}

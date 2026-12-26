// 意义引擎第一百三十二门 Open Trivia DB 全局计数目录草案核
// (CMD254·liudi-real-s6j6-1225)
// 侦察真抓:Open Trivia Database(无 key),/api_count_global.php;
// totalResults=21783(overall.total_num_of_questions 全局计数口径,
// 样本前三类按 categoryId 升序,非全部 24 类明细已明标)。
// 问答题库计数域,与既有 131 门不同域。样本只收类目计数,
// 不收题目/答案内容;overall 分项和与总数差 17 如实留痕不垫平;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
// 候选留痕:REST Countries v3.1 已弃用(success=false)未选;
// Jikan 空回复(curl 52/http000)未选不绕。
export interface OpenTdbCategoryEntry {
  categoryId: number; totalQuestions: number; pendingQuestions: number;
  verifiedQuestions: number; rejectedQuestions: number;
}
export interface OpenTdbCountsCatalogDraft {
  source: 'opentdb-counts'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: OpenTdbCategoryEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENTDB_COUNTS_ENDPOINT =
  'https://opentdb.com/api_count_global.php';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`opentdb-counts ${w} not object`);
  return v as Record<string, unknown>;
}
function nonNegInt(v: unknown, w: string): number {
  if (!Number.isInteger(v) || (v as number) < 0) throw new Error(`opentdb-counts ${w} invalid`);
  return v as number;
}
export function parseOpenTdbCounts(jsonText: string, limit = 3): { total: number; categoryCount: number; entries: OpenTdbCategoryEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('opentdb-counts json invalid'); }
  const r = rec(root, 'root');
  const overall = rec(r.overall, 'overall');
  const total = nonNegInt(overall.total_num_of_questions, 'total');
  if (total <= 0) throw new Error('opentdb-counts total invalid');
  const categories = rec(r.categories, 'categories');
  const ids = Object.keys(categories).map((k) => Number(k)).sort((a, b) => a - b);
  if (ids.length === 0 || ids.some((id) => !Number.isInteger(id) || id <= 0)) throw new Error('opentdb-counts categories invalid');
  const entries: OpenTdbCategoryEntry[] = [];
  for (const id of ids) {
    const e = rec(categories[String(id)], 'entry');
    const entry: OpenTdbCategoryEntry = {
      categoryId: id,
      totalQuestions: nonNegInt(e.total_num_of_questions, 'totalQuestions'),
      pendingQuestions: nonNegInt(e.total_num_of_pending_questions, 'pendingQuestions'),
      verifiedQuestions: nonNegInt(e.total_num_of_verified_questions, 'verifiedQuestions'),
      rejectedQuestions: nonNegInt(e.total_num_of_rejected_questions, 'rejectedQuestions'),
    };
    if (entries.length < limit) entries.push(entry);
  }
  return { total, categoryCount: ids.length, entries };
}
export function verifyOpenTdbCountsCatalogDraft(d: OpenTdbCountsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'opentdb-counts') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENTDB_COUNTS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || (d.totalResults as number) <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('overall.total_num_of_questions')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.categoryId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.categoryId) || e.categoryId <= 0) errors.push(`categoryId:${e.categoryId}`);
    for (const k of ['totalQuestions', 'pendingQuestions', 'verifiedQuestions', 'rejectedQuestions'] as const) {
      if (!Number.isInteger(e[k]) || e[k] < 0) errors.push(`${k}:${e.categoryId}`);
    }
    if (Object.keys(e).length !== 5) errors.push(`extra-detail:${e.categoryId}`);
  }
  if (d.license !== 'unchecked' || d.commercialAssumed !== false) errors.push('license');
  if (d.delivered !== false) errors.push('delivered');
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

// 意义引擎第十八门 USAspending 联邦支出目录草案核（CMD254·liudi-real-s2y-1225）
// 侦察真抓:api.usaspending.gov 官方(美国财政部 USAspending,无 key),
// POST search/spending_by_award 合同类 A/B/C/D、时间窗 2025-10-01..2026-12-25,
// 按 Award Amount 降序 limit=3;响应不回总数(page_metadata.hasNext=true),
// totalResults=null 不冒充。联邦支出/合同域,与前十七门不同域。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface UsaspendingEntry {
  awardId: string; recipientName: string; awardAmount: number;
  awardingAgency: string; startDate: string; endDate: string;
}
export interface UsaspendingCatalogDraft {
  source: 'usaspending'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: UsaspendingEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const USASPENDING_ENDPOINT = 'https://api.usaspending.gov/api/v2/search/spending_by_award/';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`usaspending ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`usaspending ${w} missing`);
  return v.trim();
}
export function parseUsaspending(jsonText: string, limit = 3): { hasNext: boolean; entries: UsaspendingEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('usaspending json invalid'); }
  const r = rec(root, 'root');
  if (r.spending_level !== 'awards') throw new Error('usaspending spending_level invalid');
  if (!Array.isArray(r.results) || r.results.length === 0) throw new Error('usaspending results missing');
  const meta = rec(r.page_metadata, 'page_metadata');
  const seen = new Set<string>(); const entries: UsaspendingEntry[] = [];
  for (const raw of r.results.slice(0, limit)) {
    const p = rec(raw, 'results[]');
    const awardId = str(p['Award ID'], 'Award ID');
    if (seen.has(awardId)) throw new Error(`usaspending entry duplicate: ${awardId}`);
    seen.add(awardId);
    const amount = p['Award Amount'];
    if (typeof amount !== 'number' || !Number.isFinite(amount)) throw new Error('usaspending amount invalid');
    const startDate = str(p['Start Date'], 'Start Date');
    const endDate = str(p['End Date'], 'End Date');
    if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) throw new Error('usaspending date invalid');
    entries.push({ awardId, recipientName: str(p['Recipient Name'], 'Recipient Name'), awardAmount: amount, awardingAgency: str(p['Awarding Agency'], 'Awarding Agency'), startDate, endDate });
  }
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].awardAmount > entries[i - 1].awardAmount) throw new Error('usaspending amount order invalid');
  }
  return { hasNext: meta.hasNext === true, entries };
}
export function verifyUsaspendingCatalogDraft(d: UsaspendingCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'usaspending') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== USASPENDING_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('hasNext')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.awardId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (let i = 0; i < d.entries.length; i++) {
    const e = d.entries[i];
    if (!DATE_RE.test(e.startDate) || !DATE_RE.test(e.endDate)) errors.push(`date:${e.awardId}`);
    if (!(e.awardAmount > 0)) errors.push(`amount:${e.awardId}`);
    if (i > 0 && e.awardAmount > d.entries[i - 1].awardAmount) errors.push('amount-order');
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

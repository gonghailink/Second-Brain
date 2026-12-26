// 意义引擎第七十一门 eCFR 联邦法规标题目录草案核（CMD254·liudi-real-s2bu-1225）
// 侦察真抓:eCFR Versioner 官方 API(无 key),api/versioner/v1/titles.json;
// totalResults 50 为 titles 数组长度、CFR 标题清单口径,样本为前三条,
// 非全部标题条文明细。联邦法规编纂标题域,与 FederalRegister 每日文件、
// UK Parliament Members 不同域。样本只收 number/name/latestAmendedOn/
// latestIssueDate/upToDateAsOf/reserved,不收条文正文;许可未核、商用不假设,
// 送判/八维/真读恒 pending。候选留痕:CourtListener 探针 HTTP 401、
// GWAS Catalog 探针 HTTP 410、LDA filings 探针连接中断,bioRxiv/PeeringDB
// 探针 HTTP 200 未选(预印本域近 arXiv、网络设施域近 RIPEstat),留痕不绕、不取钥匙。
export interface EcfrTitleEntry {
  number: number; name: string; latestAmendedOn: string | null;
  latestIssueDate: string | null; upToDateAsOf: string | null; reserved: boolean;
}
export interface EcfrTitlesCatalogDraft {
  source: 'ecfr-titles'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: EcfrTitleEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ECFR_TITLES_ENDPOINT = 'https://www.ecfr.gov/api/versioner/v1/titles.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ecfr-titles ${w} not object`);
  return v as Record<string, unknown>;
}
function dateOrNull(v: unknown, w: string): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string' || !DATE_RE.test(v)) throw new Error(`ecfr-titles ${w} invalid`);
  return v;
}
export function parseEcfrTitles(jsonText: string, limit = 3): { total: number; entries: EcfrTitleEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ecfr-titles json invalid'); }
  const r = rec(root, 'root');
  const titles = r.titles;
  if (!Array.isArray(titles) || titles.length === 0) throw new Error('ecfr-titles titles missing');
  const entries: EcfrTitleEntry[] = [];
  for (const raw of titles) {
    const t = rec(raw, 'title');
    const number = t.number;
    if (typeof number !== 'number' || !Number.isInteger(number) || number <= 0) throw new Error(`ecfr-titles number invalid: ${String(number)}`);
    const name = t.name;
    if (typeof name !== 'string' || name.length === 0) throw new Error(`ecfr-titles name invalid: ${number}`);
    if (typeof t.reserved !== 'boolean') throw new Error(`ecfr-titles reserved invalid: ${number}`);
    if (entries.length < limit) entries.push({
      number, name,
      latestAmendedOn: dateOrNull(t.latest_amended_on, 'latest_amended_on'),
      latestIssueDate: dateOrNull(t.latest_issue_date, 'latest_issue_date'),
      upToDateAsOf: dateOrNull(t.up_to_date_as_of, 'up_to_date_as_of'),
      reserved: t.reserved,
    });
  }
  return { total: titles.length, entries };
}
export function verifyEcfrTitlesCatalogDraft(d: EcfrTitlesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ecfr-titles') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ECFR_TITLES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('titles.json')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.number));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!Number.isInteger(e.number) || e.number <= 0) errors.push(`number:${e.number}`);
    if (!e.name) errors.push(`name:${e.number}`);
    for (const v of [e.latestAmendedOn, e.latestIssueDate, e.upToDateAsOf]) {
      if (v !== null && !DATE_RE.test(v)) errors.push(`date:${e.number}`);
    }
    if (typeof e.reserved !== 'boolean') errors.push(`reserved:${e.number}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

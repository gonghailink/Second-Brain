// 意义引擎第八十四门 RCSB PDB 结构条目检索目录草案核（CMD254·liudi-real-s1d9-1225）
// 侦察真抓:search.rcsb.org 官方 Search API v2(无 key),PDB 结构
// 条目检索;total_count 97555 为 resolution_combined<2 查询口径,
// 样本为第一页三条,非全部条目明细。结构生物学条目域,与
// UniProt 蛋白、ChEMBL 分子、PubChem 化合物、Ensembl 物种不同域。
// 样本只收 identifier/score,不收 query_id;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
// 候选留痕:OpenAlex/Semantic Scholar/Openverse 探针 HTTP 429 未绕,
// MusicBrainz 探针 HTTP 503,Art Institute of Chicago 探针 HTTP 403
// 未绕,Met Museum search 探针 HTTP 410 已退役未选,Frankfurter
// 探针 HTTP 200 货币清单无检索总数未选。
export interface RcsbPdbEntry {
  identifier: string; score: number;
}
export interface RcsbPdbEntriesCatalogDraft {
  source: 'rcsb-pdb-entries'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: RcsbPdbEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const RCSB_PDB_ENTRIES_ENDPOINT = 'https://search.rcsb.org/rcsbsearch/v2/query?json=%7B%22query%22%3A%7B%22type%22%3A%22terminal%22%2C%22service%22%3A%22text%22%2C%22parameters%22%3A%7B%22attribute%22%3A%22rcsb_entry_info.resolution_combined%22%2C%22operator%22%3A%22less%22%2C%22value%22%3A2%7D%7D%2C%22return_type%22%3A%22entry%22%2C%22request_options%22%3A%7B%22paginate%22%3A%7B%22start%22%3A0%2C%22rows%22%3A3%7D%7D%7D';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[0-9][A-Za-z0-9]{3}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`rcsb-pdb-entries ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseRcsbPdbEntries(jsonText: string, limit = 3): { total: number; entries: RcsbPdbEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('rcsb-pdb-entries json invalid'); }
  const r = rec(root, 'root');
  if (r.result_type !== 'entry') throw new Error('rcsb-pdb-entries result_type invalid');
  if (!Number.isInteger(r.total_count) || (r.total_count as number) <= 0) throw new Error('rcsb-pdb-entries total_count invalid');
  if (!Array.isArray(r.result_set) || r.result_set.length === 0) throw new Error('rcsb-pdb-entries result_set missing');
  const entries: RcsbPdbEntry[] = [];
  for (const raw of r.result_set) {
    const e = rec(raw, 'entry');
    const { identifier, score } = e;
    if (typeof identifier !== 'string' || !ID_RE.test(identifier)) throw new Error('rcsb-pdb-entries identifier invalid');
    if (typeof score !== 'number' || !Number.isFinite(score)) throw new Error('rcsb-pdb-entries score invalid');
    if (entries.length < limit) entries.push({ identifier, score });
  }
  return { total: r.total_count as number, entries };
}
export function verifyRcsbPdbEntriesCatalogDraft(d: RcsbPdbEntriesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'rcsb-pdb-entries') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== RCSB_PDB_ENTRIES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('resolution_combined<2 query scope')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.identifier));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.identifier)) errors.push(`identifier:${e.identifier}`);
    if (typeof e.score !== 'number' || !Number.isFinite(e.score)) errors.push(`score:${e.identifier}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

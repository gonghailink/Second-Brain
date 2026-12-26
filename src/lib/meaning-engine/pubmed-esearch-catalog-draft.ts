// 意义引擎第七十八门 PubMed 文献检索目录草案核（CMD254·liudi-real-s1d1-1225）
// 侦察真抓:eutils.ncbi.nlm.nih.gov 官方 E-utilities(无 key),
// esearch db=pubmed term=climate;count 396325 为 term=climate 查询口径,
// 样本为第一页三条 PMID,非全部文献明细。生物医学文献检索域,与
// EuropePMC 文献、ClinicalTrials 试验、DailyMed 药品标签不同域。
// esearch 载荷只有 PMID 列表,样本只收 pmid,标题/作者不在载荷内不垫数;
// 许可未核、商用不假设,送判/八维/真读恒 pending。候选留痕:ONS
// 数据集探针 HTTP 200 已被第七十七门占用不撞门,National Archives
// catalog 探针 HTTP 200 但回 HTML 非 JSON,RxNorm 探针 HTTP 200 无总数
// 未选,不绕、不取钥匙。
export interface PubmedEsearchEntry {
  pmid: string;
}
export interface PubmedEsearchCatalogDraft {
  source: 'pubmed-esearch'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: PubmedEsearchEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PUBMED_ESEARCH_ENDPOINT = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=climate&retmode=json&retmax=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const PMID_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`pubmed-esearch ${w} not object`);
  return v as Record<string, unknown>;
}
export function parsePubmedEsearch(jsonText: string, limit = 3): { total: number; entries: PubmedEsearchEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('pubmed-esearch json invalid'); }
  const result = rec(rec(root, 'root').esearchresult, 'esearchresult');
  const count = result.count;
  if (typeof count !== 'string' || !PMID_RE.test(count)) throw new Error('pubmed-esearch count invalid');
  const total = Number(count);
  if (!Number.isInteger(total) || total <= 0) throw new Error('pubmed-esearch total invalid');
  const rows = result.idlist;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('pubmed-esearch idlist missing');
  const entries: PubmedEsearchEntry[] = [];
  for (const raw of rows) {
    if (typeof raw !== 'string' || !PMID_RE.test(raw)) throw new Error('pubmed-esearch pmid invalid');
    if (entries.length < limit) entries.push({ pmid: raw });
  }
  return { total, entries };
}
export function verifyPubmedEsearchCatalogDraft(d: PubmedEsearchCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'pubmed-esearch') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PUBMED_ESEARCH_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('term=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.pmid));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!PMID_RE.test(e.pmid)) errors.push(`pmid:${e.pmid}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

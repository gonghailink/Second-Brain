// 意义引擎第一百三十八门 Crossref 学术作品元数据目录草案核
// (CMD254·liudi-real-s1k3-1225)
// 侦察真抓:Crossref 官方 REST API(无 key),
// /works?rows=3&select=DOI,title,publisher,type,published,container-title;
// totalResults=190313637 为 message.total-results 口径(接口明示,
// 非垫数),样本前三条,非全部作品明细已明标。学术元数据域,
// 与 PubMed/DOAJ/PLOS/HAL/OpenAIRE/DataCite 不同源。样本只收
// doi/title/publisher/type/publishedYear/containerTitle,不收
// abstract/author 明细;许可未核、商用不假设,送判/八维/真读
// 恒 pending,不绕、不取钥匙。候选留痕:Lichess 排行榜与
// Chess.com 排行榜同域未选、TheCatAPI HTTP403 需 key 未选不绕。
export interface CrossrefEntry {
  doi: string; title: string; publisher: string; type: string;
  publishedYear: number | null; containerTitle: string | null;
}
export interface CrossrefCatalogDraft {
  source: 'crossref-works'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: CrossrefEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CROSSREF_ENDPOINT = 'https://api.crossref.org/works';
const SHA256_RE = /^[0-9a-f]{64}$/;
const DOI_RE = /^10\.\d{4,9}\/\S+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`crossref ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`crossref ${w} invalid`);
  return v;
}
function firstStr(v: unknown): string | null {
  if (!Array.isArray(v) || v.length === 0) return null;
  return typeof v[0] === 'string' && v[0].length > 0 ? v[0] : null;
}
export function parseCrossref(jsonText: string, limit = 3): { total: number | null; entries: CrossrefEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('crossref json invalid'); }
  const message = rec(rec(root, 'root').message, 'message');
  const totalRaw = message['total-results'];
  const total = typeof totalRaw === 'number' && Number.isInteger(totalRaw) && totalRaw >= 0 ? totalRaw : null;
  const items = message.items;
  if (!Array.isArray(items) || items.length === 0) throw new Error('crossref items empty');
  const entries: CrossrefEntry[] = [];
  for (const item of items) {
    const e = rec(item, 'item');
    const doi = str(e.DOI, 'DOI');
    if (!DOI_RE.test(doi)) throw new Error('crossref DOI invalid');
    const title = firstStr(e.title);
    if (!title) throw new Error('crossref title invalid');
    let year: number | null = null;
    const pub = e.published;
    if (typeof pub === 'object' && pub !== null && !Array.isArray(pub)) {
      const parts = (pub as Record<string, unknown>)['date-parts'];
      if (Array.isArray(parts) && Array.isArray(parts[0]) && typeof parts[0][0] === 'number') year = parts[0][0];
    }
    if (entries.length < limit) entries.push({
      doi, title,
      publisher: str(e.publisher, 'publisher'),
      type: str(e.type, 'type'),
      publishedYear: year,
      containerTitle: firstStr(e['container-title']),
    });
  }
  return { total, entries };
}
export function verifyCrossrefCatalogDraft(d: CrossrefCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'crossref-works') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CROSSREF_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults === null || !Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('total-results')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const dois = new Set(d.entries.map((e) => e.doi));
  if (dois.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!DOI_RE.test(e.doi)) errors.push(`doi:${e.doi}`);
    if (!e.title || !e.publisher || !e.type) errors.push(`field:${e.doi}`);
    if (e.publishedYear !== null && (!Number.isInteger(e.publishedYear) || e.publishedYear < 1000)) errors.push(`year:${e.doi}`);
    if ('abstract' in e || 'author' in e || 'authors' in e) errors.push(`extra-detail:${e.doi}`);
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

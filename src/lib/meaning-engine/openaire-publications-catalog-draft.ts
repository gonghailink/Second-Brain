// 意义引擎第八十七门 OpenAIRE 出版物检索目录草案核（CMD254·liudi-real-s3c8-1225）
// 侦察真抓:api.openaire.eu 官方 search publications API(无 key),
// title=climate;header.total 634271 为 title=climate 查询口径,样本为
// 第一页三条,非全部 OpenAIRE 出版物明细。欧洲研究图谱出版物聚合域,
// 与 Crossref DOI 元数据、HAL 法国档案、PLOS 期刊文章、DataCite DOI
// 不同域。样本只收 objIdentifier/title/dateOfAcceptance/bestAccessRight,
// 作者/摘要/全文链接不收;许可未核、商用不假设,送判/八维/真读恒
// pending。候选留痕:US Census ACS 探针回 Missing Key 页未绕、GWAS
// Catalog 探针 HTTP 410、iDigBio 探针 HTTP 410、InterPro 探针超时、
// Frankfurter 汇率探针 HTTP 200 无检索总数未选,不取钥匙。
export interface OpenairePublicationEntry {
  objIdentifier: string; title: string;
  dateOfAcceptance: string; bestAccessRight: string;
}
export interface OpenairePublicationsCatalogDraft {
  source: 'openaire-publications'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OpenairePublicationEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OPENAIRE_PUBLICATIONS_ENDPOINT = 'https://api.openaire.eu/search/publications?title=climate&size=3&format=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
const OBJID_RE = /^[0-9a-f]{12}::[0-9a-f]{32}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`openaire-publications ${w} not object`);
  return v as Record<string, unknown>;
}
function dollar(v: unknown, w: string): unknown {
  return rec(v, w)['$'];
}
export function parseOpenairePublications(jsonText: string, limit = 3): { total: number; entries: OpenairePublicationEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('openaire-publications json invalid'); }
  const response = rec(rec(root, 'root').response, 'response');
  const total = dollar(rec(response.header, 'header').total, 'total');
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('openaire-publications total invalid');
  const rows = rec(response.results, 'results').result;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('openaire-publications results missing');
  const entries: OpenairePublicationEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'result');
    const objIdentifier = dollar(rec(r.header, 'result-header')['dri:objIdentifier'], 'objIdentifier');
    if (typeof objIdentifier !== 'string' || !OBJID_RE.test(objIdentifier)) throw new Error('openaire-publications objIdentifier invalid');
    const entity = rec(rec(r.metadata, 'metadata')['oaf:entity'], 'oaf:entity');
    const result = rec(entity['oaf:result'], 'oaf:result');
    const titleRaw = Array.isArray(result.title) ? result.title[0] : result.title;
    const title = dollar(titleRaw, 'title');
    if (typeof title !== 'string' || title.length === 0) throw new Error('openaire-publications title invalid');
    const dateOfAcceptance = dollar(result.dateofacceptance, 'dateofacceptance');
    if (typeof dateOfAcceptance !== 'string' || Number.isNaN(Date.parse(dateOfAcceptance))) throw new Error('openaire-publications dateOfAcceptance invalid');
    const bestAccessRight = rec(result.bestaccessright, 'bestaccessright')['@classid'];
    if (typeof bestAccessRight !== 'string' || bestAccessRight.length === 0) throw new Error('openaire-publications bestAccessRight invalid');
    if (entries.length < limit) entries.push({ objIdentifier, title, dateOfAcceptance, bestAccessRight });
  }
  return { total: total as number, entries };
}
export function verifyOpenairePublicationsCatalogDraft(d: OpenairePublicationsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'openaire-publications') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OPENAIRE_PUBLICATIONS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('title=climate')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.objIdentifier));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!OBJID_RE.test(e.objIdentifier)) errors.push(`objIdentifier:${e.objIdentifier}`);
    if (!e.title) errors.push(`title:${e.objIdentifier}`);
    if (Number.isNaN(Date.parse(e.dateOfAcceptance))) errors.push(`dateOfAcceptance:${e.objIdentifier}`);
    if (!e.bestAccessRight) errors.push(`bestAccessRight:${e.objIdentifier}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

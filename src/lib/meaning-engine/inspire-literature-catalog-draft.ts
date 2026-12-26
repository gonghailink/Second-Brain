// 意义引擎第五十八门 INSPIRE-HEP 高能物理文献目录草案核（CMD254·liudi-real-s2bm-1225）
// 侦察真抓:INSPIRE-HEP 官方 literature API(无 key),
// q=title:climate&size=3&fields=titles,publication_info,document_type,dois,control_number;
// hits.total=118 为该查询口径命中总数,样本为第一页三条,非全部 INSPIRE 文献明细。
// 高能物理文献目录域,与 arXiv 预印本、DOAJ 开放获取文章、Crossref DOI 元数据不同域。
// 样本只收 id/controlNumber/title/year/documentType/doi,不收作者;许可未核、商用不假设,
// 送判/八维/真读恒 pending。候选 OpenAlex 探针 HTTP 429、DBLP HTTP 202 挑战页,
// 留痕不绕、不取钥匙。
export interface InspireLiteratureEntry {
  id: string; controlNumber: number; title: string; year: number;
  documentType: string; doi: string;
}
export interface InspireLiteratureCatalogDraft {
  source: 'inspire-literature'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: InspireLiteratureEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const INSPIRE_LITERATURE_ENDPOINT = 'https://inspirehep.net/api/literature?q=title%3Aclimate&size=3&fields=titles,publication_info,document_type,dois,control_number';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`inspire-literature ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`inspire-literature ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`inspire-literature ${w} invalid`);
  return v;
}
function first(v: unknown, w: string): Record<string, unknown> {
  if (!Array.isArray(v) || v.length === 0) throw new Error(`inspire-literature ${w} missing`);
  return rec(v[0], w);
}
export function parseInspireLiterature(jsonText: string, limit = 3): { total: number; entries: InspireLiteratureEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('inspire-literature json invalid'); }
  const hits = rec(rec(root, 'root').hits, 'hits');
  if (!Array.isArray(hits.hits) || hits.hits.length === 0) throw new Error('inspire-literature entries missing');
  const total = num(hits.total, 'total');
  if (!Number.isInteger(total) || total <= 0) throw new Error('inspire-literature total invalid');
  const entries: InspireLiteratureEntry[] = [];
  for (const raw of hits.hits) {
    const h = rec(raw, 'hit');
    const id = str(h.id, 'id');
    if (!ID_RE.test(id)) throw new Error(`inspire-literature id invalid: ${id}`);
    const m = rec(h.metadata, 'metadata');
    const controlNumber = num(m.control_number, 'control_number');
    if (!Number.isInteger(controlNumber) || controlNumber <= 0) throw new Error(`inspire-literature control_number invalid: ${id}`);
    const year = num(first(m.publication_info, 'publication_info').year, 'year');
    if (!Number.isInteger(year) || year <= 0) throw new Error(`inspire-literature year invalid: ${id}`);
    const documentType = Array.isArray(m.document_type) ? str(m.document_type[0], 'document_type') : '';
    const doi = str(first(m.dois, 'dois').value, 'doi');
    if (!doi.startsWith('10.')) throw new Error(`inspire-literature doi invalid: ${id}`);
    if (entries.length < limit) {
      entries.push({ id, controlNumber, title: str(first(m.titles, 'titles').title, 'title'), year, documentType, doi });
    }
  }
  return { total, entries };
}
export function verifyInspireLiteratureCatalogDraft(d: InspireLiteratureCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'inspire-literature') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== INSPIRE_LITERATURE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('literature query')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!Number.isInteger(e.controlNumber) || e.controlNumber <= 0) errors.push(`controlNumber:${e.id}`);
    if (!e.title) errors.push(`title:${e.id}`);
    if (!Number.isInteger(e.year) || e.year <= 0) errors.push(`year:${e.id}`);
    if (!e.documentType) errors.push(`documentType:${e.id}`);
    if (!e.doi.startsWith('10.')) errors.push(`doi:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

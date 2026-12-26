// 意义引擎第八十门 CERN Open Data 记录目录草案核（CMD254·liudi-real-s2c2-1225）
// 侦察真抓:opendata.cern.ch 官方 records API(无 key),size=3;
// hits.total 82446 为 records 目录口径,样本为第一页三条,非全部记录明细。
// 高能物理开放数据集/软件记录域,与 INSPIRE-HEP 文献、Zenodo 通用记录
// 不同域。样本只收 recid/title/typePrimary/experiment/datePublished,
// 不收 abstract/files;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:OpenAlex works 探针 HTTP 429 限速不绕不取钥匙,PDBe summary
// 探针 HTTP 200 单条无目录总数未选,catalog.data.gov package_search
// 探针 HTTP 404 如实登记。
export interface CernOpendataEntry {
  recid: string; title: string; typePrimary: string; experiment: string; datePublished: string;
}
export interface CernOpendataCatalogDraft {
  source: 'cern-opendata-records'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CernOpendataEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CERN_OPENDATA_ENDPOINT = 'https://opendata.cern.ch/api/records/?size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const RECID_RE = /^[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`cern-opendata ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`cern-opendata ${w} invalid`);
  return v;
}
export function parseCernOpendata(jsonText: string, limit = 3): { total: number; entries: CernOpendataEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('cern-opendata json invalid'); }
  const hits = rec(rec(root, 'root').hits, 'hits');
  const total = hits.total;
  if (typeof total !== 'number' || !Number.isInteger(total) || total <= 0) throw new Error('cern-opendata total invalid');
  const rows = hits.hits;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('cern-opendata hits missing');
  const entries: CernOpendataEntry[] = [];
  for (const raw of rows) {
    const h = rec(raw, 'hit');
    const recid = str(h.id, 'recid');
    if (!RECID_RE.test(recid)) throw new Error('cern-opendata recid invalid');
    const m = rec(h.metadata, 'metadata');
    const type = rec(m.type, 'type');
    const exp = m.experiment;
    if (!Array.isArray(exp) || exp.length === 0) throw new Error('cern-opendata experiment invalid');
    if (entries.length < limit) entries.push({
      recid, title: str(m.title, 'title'), typePrimary: str(type.primary, 'typePrimary'),
      experiment: str(exp[0], 'experiment'), datePublished: str(m.date_published, 'datePublished'),
    });
  }
  return { total, entries };
}
export function verifyCernOpendataCatalogDraft(d: CernOpendataCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'cern-opendata-records') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CERN_OPENDATA_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('hits.total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.recid));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!RECID_RE.test(e.recid)) errors.push(`recid:${e.recid}`);
    if (!e.title || !e.typePrimary || !e.experiment || !e.datePublished) errors.push(`entry:${e.recid}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

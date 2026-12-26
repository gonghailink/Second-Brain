// 意义引擎第一百四十七门 Socrata 目录发现目录草案核
// (CMD254·liudi-real-s2m4-1225)
// 侦察真抓:Socrata Discovery API(无 key),/api/catalog/v1?limit=3;
// 接口明示 resultSetSize=10000,totalResults=10000 并明标目录检索
// 口径(非 Socrata 全集),样本前三条,非全部数据集明细已明标。
// Socrata 跨域数据集目录发现域,与 NYC311 单数据集(erm2-nwe9)、
// WorldBank 第4门不同源不同端点。样本只收 id/name/type/domain/
// updatedAt,不收 description/columns/owner 明细;许可未核、商用
// 不假设,送判/八维/真读恒 pending,不绕、不取钥匙。候选留痕:
// Launch Library HTTP429 限流未选不绕、OpenAlex/Semantic Scholar
// HTTP429 未选、OpenBreweryDB/Art Institute HTTP403 未选不绕、
// ReliefWeb HTTP410 未选、catalog.data.gov HTTP404 未选、
// data.gov.au HTTP503 未选、FAO 超时未选、NARA 返回 HTML 非 API 未选。
export interface SocrataCatalogEntry {
  id: string; name: string; type: string; domain: string; updatedAt: string;
}
export interface SocrataCatalogDraft {
  source: 'socrata-catalog'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: SocrataCatalogEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const SOCRATA_CATALOG_ENDPOINT = 'https://api.us.socrata.com/api/catalog/v1';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`socrata-catalog ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`socrata-catalog ${w} invalid`);
  return v;
}
export function parseSocrataCatalog(jsonText: string, limit = 3): { total: number | null; entries: SocrataCatalogEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('socrata-catalog json invalid'); }
  const r = rec(root, 'root');
  if (typeof r.resultSetSize !== 'number' || r.resultSetSize <= 0) throw new Error('socrata-catalog resultSetSize invalid');
  const results = r.results;
  if (!Array.isArray(results) || results.length === 0) throw new Error('socrata-catalog results empty');
  const entries: SocrataCatalogEntry[] = [];
  for (const item of results) {
    const e = rec(item, 'item');
    const res = rec(e.resource, 'resource');
    const meta = rec(e.metadata, 'metadata');
    if (entries.length < limit) entries.push({
      id: str(res.id, 'id'),
      name: str(res.name, 'name'),
      type: str(res.type, 'type'),
      domain: str(meta.domain, 'domain'),
      updatedAt: str(res.updatedAt, 'updatedAt'),
    });
  }
  return { total: r.resultSetSize, entries };
}
export function verifySocrataCatalogDraft(d: SocrataCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'socrata-catalog') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== SOCRATA_CATALOG_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 10000) errors.push('totalResults');
  if (!d.totalResultsScope.includes('resultSetSize')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.name || !e.type || !e.domain || !e.updatedAt) errors.push(`field:${e.id}`);
    if ('description' in e || 'columns' in e || 'owner' in e) errors.push(`extra-detail:${e.id}`);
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

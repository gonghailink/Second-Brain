// 意义引擎第七十五门 V&A 博物馆藏品搜索目录草案核（CMD254·liudi-real-s3bw-1225）
// 侦察真抓:Victoria and Albert Museum 官方 API v2(无 key),
// objects/search?q=climate&page_size=3;info.record_count 为
// q=climate 查询口径精确计数,样本为第一页三条,非全部藏品明细。
// 博物馆藏品域,与 Cleveland Museum of Art 艺术品、LOC 检索、
// Internet Archive 不同域。样本只收 systemNumber/accessionNumber/
// objectType/availableToBook,不收图片与地点明细;primaryTitle 等
// 样本为空不垫数。许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:RCSB PDB holdings 探针 HTTP 200 未选(仅结构 id 清单偏薄)、
// postcodes.io 探针 HTTP 200 未选(精确坐标且无总数)、REST Countries
// 探针版本已弃用、Open Brewery DB 探针 HTTP 403、Gutendex 探针超时,
// 留痕不绕、不取钥匙。
export interface VamEntry {
  systemNumber: string; accessionNumber: string; objectType: string;
  availableToBook: boolean;
}
export interface VamCatalogDraft {
  source: 'vam-objects'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: VamEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const VAM_ENDPOINT = 'https://api.vam.ac.uk/v2/objects/search?q=climate&page_size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const SYSTEM_RE = /^O[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`vam ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`vam ${w} invalid`);
  return v;
}
export function parseVam(jsonText: string, limit = 3): { total: number; entries: VamEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('vam json invalid'); }
  const top = rec(root, 'root');
  const info = rec(top.info, 'info');
  const total = info.record_count;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('vam record_count invalid');
  if (info.record_count_exact !== true) throw new Error('vam record_count not exact');
  if (!Array.isArray(top.records) || top.records.length === 0) throw new Error('vam records missing');
  const entries: VamEntry[] = [];
  for (const raw of top.records) {
    const e = rec(raw, 'record');
    const systemNumber = str(e.systemNumber, 'systemNumber');
    if (!SYSTEM_RE.test(systemNumber)) throw new Error(`vam systemNumber invalid: ${systemNumber}`);
    const accessionNumber = str(e.accessionNumber, 'accessionNumber');
    const objectType = str(e.objectType, 'objectType');
    if (typeof e.availableToBook !== 'boolean') throw new Error(`vam availableToBook invalid: ${systemNumber}`);
    if (entries.length < limit) entries.push({ systemNumber, accessionNumber, objectType, availableToBook: e.availableToBook });
  }
  return { total: total as number, entries };
}
export function verifyVamCatalogDraft(d: VamCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'vam-objects') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== VAM_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('record_count')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.systemNumber));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!SYSTEM_RE.test(e.systemNumber)) errors.push(`systemNumber:${e.systemNumber}`);
    if (!e.accessionNumber) errors.push(`accessionNumber:${e.systemNumber}`);
    if (!e.objectType) errors.push(`objectType:${e.systemNumber}`);
    if (typeof e.availableToBook !== 'boolean') errors.push(`availableToBook:${e.systemNumber}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

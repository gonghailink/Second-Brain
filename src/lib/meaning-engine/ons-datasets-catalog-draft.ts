// 意义引擎第七十七门 英国国家统计局 ONS 数据集目录草案核（CMD254·liudi-real-s6d1-1225）
// 侦察真抓:ONS 官方 API(无 key),api.beta.ons.gov.uk/v1/datasets;
// total_count 为数据集目录口径,样本为第一页三条,非全部数据集明细。
// 英国官方统计数据集目录域,与 data.gov.uk 政府数据目录、Eurostat
// 统计数据、DBnomics 数据集目录不同域。样本只收 id/title/
// releaseFrequency/state/lastUpdated,不收 contacts 联系人与 description;
// 许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选留痕:ECB 数据 API 探针 HTTP 400、CERN Open Data 与 USGS
// 水文探针 HTTP 200 未选(域另排),留痕不绕、不取钥匙。
export interface OnsEntry {
  id: string; title: string; releaseFrequency: string;
  state: string; lastUpdated: string;
}
export interface OnsCatalogDraft {
  source: 'ons-datasets'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: OnsEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ONS_ENDPOINT = 'https://api.beta.ons.gov.uk/v1/datasets?limit=3&offset=0';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`ons ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`ons ${w} invalid`);
  return v;
}
export function parseOns(jsonText: string, limit = 3): { total: number; entries: OnsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('ons json invalid'); }
  const r = rec(root, 'root');
  if (!Number.isInteger(r.total_count) || (r.total_count as number) <= 0) throw new Error('ons total_count invalid');
  if (!Array.isArray(r.items) || r.items.length === 0) throw new Error('ons items missing');
  const entries: OnsEntry[] = [];
  for (const raw of r.items) {
    const e = rec(raw, 'entry');
    const id = str(e.id, 'id');
    if (!ID_RE.test(id)) throw new Error(`ons id invalid: ${id}`);
    const lastUpdated = str(e.last_updated, 'last_updated');
    if (!DATE_RE.test(lastUpdated)) throw new Error(`ons date invalid: ${id}`);
    if (entries.length < limit) entries.push({
      id, title: str(e.title, 'title'),
      releaseFrequency: str(e.release_frequency, 'release_frequency'),
      state: str(e.state, 'state'), lastUpdated,
    });
  }
  return { total: r.total_count as number, entries };
}
export function verifyOnsCatalogDraft(d: OnsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'ons-datasets') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ONS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('total_count')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.title || !e.releaseFrequency || !e.state) errors.push(`fields:${e.id}`);
    if (!DATE_RE.test(e.lastUpdated)) errors.push(`date:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

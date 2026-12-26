// 意义引擎第一百六十九门 data.gouv.fr 法国开放数据目录
// 草案核(CMD254·liudi-real-s1m24-1225)
// 侦察真抓:data.gouv.fr 官方 API(无 key),
// datasets/?page_size=3;接口明示 total=78317,
// 明标数据集目录查询口径,样本前三非全部明细。
// 法国开放数据门户域,与既有 Canada Open Data/
// data.gov.uk/HDX/Socrata 不同源,已查实盘 163 件
// 草案避重,避重复门 96/138/139/143/145。
// 样本只收 id/title/slug/createdAt/lastModified,
// 不收 description/contact_points/resources/
// organization;许可未核、商用不假设,送判/八维/
// 真读恒 pending。候选 JMA/HKO 天气 API 亦 200,
// 本门取数据集目录域,如实留痕。
export interface DataGouvFrDatasetsEntry {
  id: string; title: string; slug: string;
  createdAt: string; lastModified: string;
}
export interface DataGouvFrDatasetsCatalogDraft {
  source: 'datagouvfr-datasets'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: DataGouvFrDatasetsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const DATAGOUVFR_DATASETS_ENDPOINT = 'https://www.data.gouv.fr/api/1/datasets/?page_size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseDataGouvFrDatasets(jsonText: string, limit = 3): { total: number | null; entries: DataGouvFrDatasetsEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('datagouvfr-datasets json invalid'); }
  if (!root || typeof root !== 'object') throw new Error('datagouvfr-datasets root invalid');
  const r = root as Record<string, unknown>;
  if (!Array.isArray(r.data) || r.data.length === 0) throw new Error('datagouvfr-datasets data invalid');
  if (typeof r.total !== 'number' || r.total <= 0) throw new Error('datagouvfr-datasets total invalid');
  const entries: DataGouvFrDatasetsEntry[] = [];
  for (const item of r.data) {
    if (!item || typeof item !== 'object') throw new Error('datagouvfr-datasets entry invalid');
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || !e.id || typeof e.title !== 'string' || !e.title
      || typeof e.slug !== 'string' || !e.slug
      || typeof e.created_at !== 'string' || !e.created_at
      || typeof e.last_modified !== 'string' || !e.last_modified) {
      throw new Error('datagouvfr-datasets field invalid');
    }
    if (entries.length < limit) {
      entries.push({
        id: e.id, title: e.title, slug: e.slug,
        createdAt: e.created_at, lastModified: e.last_modified,
      });
    }
  }
  return { total: r.total, entries };
}
export function verifyDataGouvFrDatasetsCatalogDraft(d: DataGouvFrDatasetsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'datagouvfr-datasets') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== DATAGOUVFR_DATASETS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 78317) errors.push('totalResults');
  if (!d.totalResultsScope.includes('page_size=3')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.title || !e.slug || !e.createdAt || !e.lastModified) errors.push(`field:${e.id}`);
    if ('description' in e || 'contact_points' in e || 'resources' in e || 'organization' in e) errors.push(`extra-detail:${e.id}`);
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

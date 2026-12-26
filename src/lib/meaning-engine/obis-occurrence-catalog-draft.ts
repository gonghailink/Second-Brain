// 意义引擎第八十三门 OBIS 海洋生物多样性出现记录目录草案核（CMD254·liudi-real-s3c4-1225）
// 侦察真抓:api.obis.org 官方 occurrence API(无 key),
// scientificname=Gadus morhua;total 3234173 为该物种查询口径,
// 样本为第一页三条,非全部 OBIS 出现记录明细。海洋生物多样性域,
// 与 GBIF 出现记录、iNaturalist 观测、Catalogue of Life 数据集不同域。
// 样本只收 id/scientificName/datasetID/dateYear/basisOfRecord,
// 精确坐标与 occurrenceID 不收;许可未核、商用不假设,
// 送判/八维/真读恒 pending。候选留痕:RCSB PDB 搜索探针 HTTP 200
// 未选、OpenAlex works 探针 HTTP 429 限速,不绕、不取钥匙。
export interface ObisOccurrenceEntry {
  id: string; scientificName: string; datasetID: string;
  dateYear: number; basisOfRecord: string;
}
export interface ObisOccurrenceCatalogDraft {
  source: 'obis-occurrence'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: ObisOccurrenceEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const OBIS_OCCURRENCE_ENDPOINT = 'https://api.obis.org/v3/occurrence?scientificname=Gadus%20morhua&size=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`obis-occurrence ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseObisOccurrence(jsonText: string, limit = 3): { total: number; entries: ObisOccurrenceEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('obis-occurrence json invalid'); }
  const r0 = rec(root, 'root');
  const total = r0.total;
  if (!Number.isInteger(total) || (total as number) <= 0) throw new Error('obis-occurrence total invalid');
  const rows = r0.results;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('obis-occurrence results missing');
  const entries: ObisOccurrenceEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'result');
    if (typeof r.id !== 'string' || !ID_RE.test(r.id)) throw new Error('obis-occurrence id invalid');
    if (typeof r.scientificName !== 'string' || r.scientificName.length === 0) throw new Error('obis-occurrence scientificName invalid');
    if (typeof r.datasetID !== 'string' || r.datasetID.length === 0) throw new Error('obis-occurrence datasetID invalid');
    if (!Number.isInteger(r.date_year)) throw new Error('obis-occurrence dateYear invalid');
    if (typeof r.basisOfRecord !== 'string' || r.basisOfRecord.length === 0) throw new Error('obis-occurrence basisOfRecord invalid');
    if (entries.length < limit) entries.push({ id: r.id, scientificName: r.scientificName, datasetID: r.datasetID, dateYear: r.date_year as number, basisOfRecord: r.basisOfRecord });
  }
  return { total: total as number, entries };
}
export function verifyObisOccurrenceCatalogDraft(d: ObisOccurrenceCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'obis-occurrence') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== OBIS_OCCURRENCE_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('Gadus morhua')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.scientificName) errors.push(`scientificName:${e.id}`);
    if (!Number.isInteger(e.dateYear)) errors.push(`dateYear:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

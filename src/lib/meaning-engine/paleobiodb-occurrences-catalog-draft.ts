// 意义引擎第五十九门 Paleobiology Database 化石产出目录草案核（CMD254·liudi-real-s6br-1225）
// 侦察真抓:Paleobiology Database 官方 data1.2 occs/list API(无 key),
// base_name=Canis&limit=3&rowcount;records_found=710 为该查询口径命中总数,
// 样本为第一页三条,非全部化石产出明细。化石产出目录域,与 GBIF/iNaturalist
// 现代物种产出、UniProt/ChEMBL 分子数据不同域。样本只收
// id/taxonName/identifiedName/rank/earlyInterval/earlyAgeMa/lateAgeMa,
// 不收采集者与文献个人字段;许可未核、商用不假设,送判/八维/真读恒 pending。
// 候选 REST Countries/Frankfurter 探针 HTTP 301、OBIS 连接失败,留痕不绕、不取钥匙。
export interface PaleobiodbOccurrenceEntry {
  id: string; taxonName: string; identifiedName: string; rank: number;
  earlyInterval: string; earlyAgeMa: number; lateAgeMa: number;
}
export interface PaleobiodbOccurrencesCatalogDraft {
  source: 'paleobiodb-occurrences'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: PaleobiodbOccurrenceEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const PALEOBIODB_OCCURRENCES_ENDPOINT = 'https://paleobiodb.org/data1.2/occs/list.json?base_name=Canis&limit=3&rowcount';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^occ:[0-9]+$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`paleobiodb-occurrences ${w} not object`);
  return v as Record<string, unknown>;
}
function num(v: unknown, w: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`paleobiodb-occurrences ${w} invalid`);
  return v;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`paleobiodb-occurrences ${w} invalid`);
  return v;
}
export function parsePaleobiodbOccurrences(jsonText: string, limit = 3): { total: number; entries: PaleobiodbOccurrenceEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('paleobiodb-occurrences json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.records) || r.records.length === 0) throw new Error('paleobiodb-occurrences entries missing');
  const total = num(r.records_found, 'records_found');
  if (!Number.isInteger(total) || total <= 0) throw new Error('paleobiodb-occurrences total invalid');
  const entries: PaleobiodbOccurrenceEntry[] = [];
  for (const raw of r.records) {
    const x = rec(raw, 'record');
    const id = str(x.oid, 'oid');
    if (!ID_RE.test(id)) throw new Error(`paleobiodb-occurrences id invalid: ${id}`);
    const rank = num(x.rnk, 'rnk');
    if (!Number.isInteger(rank) || rank <= 0) throw new Error(`paleobiodb-occurrences rank invalid: ${id}`);
    const earlyAgeMa = num(x.eag, 'eag');
    const lateAgeMa = num(x.lag, 'lag');
    if (earlyAgeMa < lateAgeMa || lateAgeMa < 0) throw new Error(`paleobiodb-occurrences age invalid: ${id}`);
    if (entries.length < limit) {
      entries.push({ id, taxonName: str(x.tna, 'tna'), identifiedName: str(x.idn, 'idn'), rank, earlyInterval: str(x.oei, 'oei'), earlyAgeMa, lateAgeMa });
    }
  }
  return { total, entries };
}
export function verifyPaleobiodbOccurrencesCatalogDraft(d: PaleobiodbOccurrencesCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'paleobiodb-occurrences') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== PALEOBIODB_OCCURRENCES_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('occs query')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.taxonName) errors.push(`taxonName:${e.id}`);
    if (!e.identifiedName) errors.push(`identifiedName:${e.id}`);
    if (!Number.isInteger(e.rank) || e.rank <= 0) errors.push(`rank:${e.id}`);
    if (!e.earlyInterval) errors.push(`earlyInterval:${e.id}`);
    if (e.earlyAgeMa < e.lateAgeMa || e.lateAgeMa < 0) errors.push(`age:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

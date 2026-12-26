// 意义引擎第二十一门 CDC NCHS 死亡统计目录草案核（CMD254·liudi-real-s3aa-1225）
// 侦察真抓:data.cdc.gov Socrata 官方(CDC/NCHS,无 key),数据集 bi63-dtpu
// NCHS - Leading Causes of Death: United States,state='United States'
// 按 year DESC,deaths DESC limit=3;count(*) 全集 10868 行(1999-2017,
// 末年陈旧明标),totalResultsScope 明标非全部 CDC 数据集。
// 公共卫生死亡统计域,与前二十门不同域。CourtListener API 401 需鉴权已拒。
// 许可未核,商用不假设;只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface CdcMortalityEntry {
  year: number; cause113: string; causeName: string;
  state: string; deaths: number; aadr: number;
}
export interface CdcMortalityCatalogDraft {
  source: 'cdc-nchs-mortality'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CdcMortalityEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CDC_MORTALITY_ENDPOINT = 'https://data.cdc.gov/resource/bi63-dtpu.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`cdc-mortality ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`cdc-mortality ${w} missing`);
  return v.trim();
}
function num(v: unknown, w: string): number {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new Error(`cdc-mortality ${w} invalid`);
  return n;
}
export function parseCdcMortality(jsonText: string, limit = 3): { entries: CdcMortalityEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('cdc-mortality json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('cdc-mortality rows missing');
  const seen = new Set<string>(); const entries: CdcMortalityEntry[] = [];
  for (const raw of root.slice(0, limit)) {
    const p = rec(raw, 'rows[]');
    const year = num(p.year, 'year');
    if (!Number.isInteger(year) || year < 1999 || year > 2017) throw new Error('cdc-mortality year out of dataset range');
    const causeName = str(p.cause_name, 'cause_name');
    const key = `${year}|${causeName}|${str(p.state, 'state')}`;
    if (seen.has(key)) throw new Error(`cdc-mortality entry duplicate: ${key}`);
    seen.add(key);
    const deaths = num(p.deaths, 'deaths');
    const aadr = num(p.aadr, 'aadr');
    if (!(deaths > 0) || !(aadr > 0)) throw new Error('cdc-mortality deaths/aadr invalid');
    entries.push({ year, cause113: str(p._113_cause_name, '_113_cause_name'), causeName, state: str(p.state, 'state'), deaths, aadr });
  }
  for (let i = 1; i < entries.length; i++) {
    if (entries[i].year > entries[i - 1].year) throw new Error('cdc-mortality year order invalid');
    if (entries[i].year === entries[i - 1].year && entries[i].deaths > entries[i - 1].deaths) throw new Error('cdc-mortality deaths order invalid');
  }
  return { entries };
}
export function verifyCdcMortalityCatalogDraft(d: CdcMortalityCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'cdc-nchs-mortality') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CDC_MORTALITY_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!(d.totalResults > d.sampleCount)) errors.push('totalResults');
  if (!d.totalResultsScope.includes('bi63-dtpu')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => `${e.year}|${e.causeName}|${e.state}`));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (let i = 0; i < d.entries.length; i++) {
    const e = d.entries[i];
    if (!Number.isInteger(e.year) || e.year < 1999 || e.year > 2017) errors.push(`year:${e.causeName}`);
    if (!(e.deaths > 0) || !(e.aadr > 0)) errors.push(`value:${e.causeName}`);
    if (i > 0 && e.year === d.entries[i - 1].year && e.deaths > d.entries[i - 1].deaths) errors.push('deaths-order');
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

// 意义引擎第一百四十五门 World Bank 国家目录草案核
// (CMD254·liudi-real-s2m2-1225)
// 侦察真抓:World Bank 官方 API(无 key),/v2/country?format=json&per_page=3;
// 接口明示 total=296(国家/聚合体目录口径),样本前三条非全部明细已明标。
// 全球发展机构国家目录域,与 IMF 指标/UN SDG 不同源。样本只收
// id/iso2Code/name/region/incomeLevel/capitalCity,不收经纬度明细;
// 许可未核、商用不假设,送判/八维/真读恒 pending,不绕、不取钥匙。
export interface WorldbankEntry {
  id: string; iso2Code: string; name: string; region: string;
  incomeLevel: string; capitalCity: string;
}
export interface WorldbankCatalogDraft {
  source: 'worldbank-countries'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: WorldbankEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const WORLDBANK_ENDPOINT = 'https://api.worldbank.org/v2/country';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`worldbank ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`worldbank ${w} invalid`);
  return v;
}
export function parseWorldbank(jsonText: string, limit = 3): { total: number | null; entries: WorldbankEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('worldbank json invalid'); }
  if (!Array.isArray(root) || root.length !== 2) throw new Error('worldbank root invalid');
  const meta = rec(root[0], 'meta');
  const total = typeof meta.total === 'number' ? meta.total : null;
  const rows = root[1];
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('worldbank rows empty');
  const entries: WorldbankEntry[] = [];
  for (const item of rows) {
    const e = rec(item, 'item');
    if (entries.length < limit) entries.push({
      id: str(e.id, 'id'),
      iso2Code: str(e.iso2Code, 'iso2Code'),
      name: str(e.name, 'name'),
      region: str(rec(e.region, 'region').value, 'region.value').trim(),
      incomeLevel: str(rec(e.incomeLevel, 'incomeLevel').value, 'incomeLevel.value'),
      capitalCity: typeof e.capitalCity === 'string' ? e.capitalCity : '',
    });
  }
  return { total, entries };
}
export function verifyWorldbankCatalogDraft(d: WorldbankCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'worldbank-countries') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== WORLDBANK_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 296) errors.push('totalResults');
  if (!d.totalResultsScope.includes('total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.id));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.id || !e.iso2Code || !e.name || !e.region || !e.incomeLevel) errors.push(`field:${e.id}`);
    if ('latitude' in e || 'longitude' in e) errors.push(`extra-detail:${e.id}`);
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

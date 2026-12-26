// 意义引擎第九十二门 CityBikes 全球共享单车网络目录草案核（CMD254·liudi-real-s6e7-1225）
// 侦察真抓:CityBikes 官方 v2 networks API(无 key),全量网络清单;
// totalResults 753 为 networks 数组长度口径,样本为清单前三条,非各
// 网络站点明细。全球共享单车网络域,与 TfL 伦敦地铁状态、UK Police
// 警队、Nominatim 地理编码不同域。样本只收 id/name/city/country/company,
// 经纬度/href/gbfs_href 不收;许可未核、商用不假设,送判/八维/真读
// 恒 pending。候选留痕:OpenAlex 探针 HTTP 429、Open Brewery DB meta
// 探针 HTTP 403、Jolpica F1 探针 HTTP 200 未选,不绕、不取钥匙。
export interface CityBikesNetworkEntry {
  id: string; name: string; city: string; country: string; company: string[];
}
export interface CityBikesNetworksCatalogDraft {
  source: 'citybikes-networks'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number;
  totalResultsScope: string; sampleCount: number; entries: CityBikesNetworkEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const CITYBIKES_NETWORKS_ENDPOINT = 'https://api.citybik.es/v2/networks';
const SHA256_RE = /^[0-9a-f]{64}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`citybikes-networks ${w} not object`);
  return v as Record<string, unknown>;
}
export function parseCityBikesNetworks(jsonText: string, limit = 3): { total: number; entries: CityBikesNetworkEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('citybikes-networks json invalid'); }
  const r0 = rec(root, 'root');
  const rows = r0.networks;
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('citybikes-networks networks missing');
  const entries: CityBikesNetworkEntry[] = [];
  for (const raw of rows) {
    const r = rec(raw, 'network');
    if (typeof r.id !== 'string' || !ID_RE.test(r.id)) throw new Error('citybikes-networks id invalid');
    if (typeof r.name !== 'string' || r.name.length === 0) throw new Error('citybikes-networks name invalid');
    const loc = rec(r.location, 'location');
    if (typeof loc.city !== 'string' || loc.city.length === 0) throw new Error('citybikes-networks city invalid');
    if (typeof loc.country !== 'string' || !COUNTRY_RE.test(loc.country)) throw new Error('citybikes-networks country invalid');
    if (!Array.isArray(r.company) || !r.company.every((x) => typeof x === 'string' && x.length > 0)) throw new Error('citybikes-networks company invalid');
    if (entries.length < limit) entries.push({ id: r.id, name: r.name, city: loc.city, country: loc.country, company: r.company as string[] });
  }
  return { total: rows.length, entries };
}
export function verifyCityBikesNetworksCatalogDraft(d: CityBikesNetworksCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'citybikes-networks') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== CITYBIKES_NETWORKS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (!Number.isInteger(d.totalResults) || d.totalResults <= 0) errors.push('totalResults');
  if (!d.totalResultsScope.includes('networks array length')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.id));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!ID_RE.test(e.id)) errors.push(`id:${e.id}`);
    if (!e.name) errors.push(`name:${e.id}`);
    if (!e.city) errors.push(`city:${e.id}`);
    if (!COUNTRY_RE.test(e.country)) errors.push(`country:${e.id}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

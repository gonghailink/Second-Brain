// 意义引擎第一百五十七门 Smithsonian GVP 全新世火山目录草案核
// (CMD254·liudi-real-s1m12-1225)
// 侦察真抓:Smithsonian Institution Global Volcanism Program
// 官方 WFS(无 key),Holocene_Volcanoes 图层 maxFeatures=3;
// 接口明示 totalFeatures=1206,totalResults=1206 明标
// 全新世火山图层口径,样本前三条非全部明细。火山地质
// 目录域,与既有 USGS 地震/气象/统计目录不同源。样本
// 只收 volcanoNumber/name/primaryType/country/region,
// 不收 geometry/经纬度/高程/喷发史明细;许可未核、
// 商用不假设,送判/八维/真读恒 pending。候选
// Statistics Finland/SCB 真抓可达但与 SSB 同为 PxWeb
// 统计主题域未选,Statbank.dk 空回复、FAOSTAT 超时,
// 均未绕、如实留痕。
export interface GvpEntry {
  volcanoNumber: number; name: string; primaryType: string;
  country: string; region: string;
}
export interface GvpCatalogDraft {
  source: 'gvp-volcanoes'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number; entries: GvpEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const GVP_ENDPOINT = 'https://webservices.volcano.si.edu/geoserver/GVP-VOTW/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=GVP-VOTW:Smithsonian_VOTW_Holocene_Volcanoes&outputFormat=application/json&maxFeatures=3';
const SHA256_RE = /^[0-9a-f]{64}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`gvp ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.length === 0) throw new Error(`gvp ${w} invalid`);
  return v;
}
export function parseGvp(jsonText: string, limit = 3): { total: number | null; entries: GvpEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('gvp json invalid'); }
  const r = rec(root, 'root');
  if (!Array.isArray(r.features) || r.features.length === 0) throw new Error('gvp features empty');
  const total = typeof r.totalFeatures === 'number' ? r.totalFeatures : null;
  const entries: GvpEntry[] = [];
  for (const item of r.features) {
    const f = rec(item, 'feature');
    const p = rec(f.properties, 'properties');
    if (typeof p.Volcano_Number !== 'number') throw new Error('gvp volcanoNumber invalid');
    if (entries.length < limit) entries.push({
      volcanoNumber: p.Volcano_Number,
      name: str(p.Volcano_Name, 'name'),
      primaryType: str(p.Primary_Volcano_Type, 'primaryType'),
      country: str(p.Country, 'country'),
      region: str(p.Region, 'region'),
    });
  }
  return { total, entries };
}
export function verifyGvpCatalogDraft(d: GvpCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'gvp-volcanoes') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== GVP_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 1206) errors.push('totalResults');
  if (!d.totalResultsScope.includes('1206')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.volcanoNumber));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.volcanoNumber || !e.name || !e.primaryType || !e.country || !e.region) errors.push(`field:${e.volcanoNumber}`);
    if ('geometry' in e || 'latitude' in e || 'longitude' in e || 'elevation' in e || 'lastEruptionYear' in e) errors.push(`extra-detail:${e.volcanoNumber}`);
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

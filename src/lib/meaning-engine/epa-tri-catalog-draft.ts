// 意义引擎第二十二门 EPA Envirofacts TRI 设施目录草案核（CMD254·liudi-real-s6ad-1225）
// 侦察真抓:data.epa.gov/efservice 官方(美国环境保护署 EPA Envirofacts,无 key),
// TRI_FACILITY/STATE_ABBR/CA/ROWS/0:2/JSON;响应为数组不回总数,
// totalResults=null 不冒充(样本 3 条仅为该查询首窗)。环境/有毒排放设施域,与前二十一门不同域。
// 样本含街道地址与联系人电话/邮箱,草案条目一律剔除不入卡;许可未核,商用不假设;
// 只做真样本解析+草案卡校验,送判/八维/真读恒 pending。
export interface EpaTriEntry {
  triFacilityId: string; facilityName: string; cityName: string;
  countyName: string; stateAbbr: string; region: string;
  facClosedInd: string; epaRegistryId: string;
}
export interface EpaTriCatalogDraft {
  source: 'epa-tri'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: null;
  totalResultsScope: string; sampleCount: number; entries: EpaTriEntry[];
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const EPA_TRI_ENDPOINT = 'https://data.epa.gov/efservice/TRI_FACILITY/STATE_ABBR/CA/ROWS/0:2/JSON';
const SHA256_RE = /^[0-9a-f]{64}$/;
const TRI_ID_RE = /^[0-9A-Z]{15}$/;
const REGISTRY_RE = /^\d{12}$/;
function rec(v: unknown, w: string): Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Error(`epa-tri ${w} not object`);
  return v as Record<string, unknown>;
}
function str(v: unknown, w: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`epa-tri ${w} missing`);
  return v.trim();
}
export function parseEpaTri(jsonText: string, limit = 3): { entries: EpaTriEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('epa-tri json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('epa-tri results missing');
  const seen = new Set<string>(); const entries: EpaTriEntry[] = [];
  for (const raw of root.slice(0, limit)) {
    const p = rec(raw, 'results[]');
    const triFacilityId = str(p.tri_facility_id, 'tri_facility_id');
    if (!TRI_ID_RE.test(triFacilityId)) throw new Error('epa-tri tri_facility_id invalid');
    if (seen.has(triFacilityId)) throw new Error(`epa-tri entry duplicate: ${triFacilityId}`);
    seen.add(triFacilityId);
    const stateAbbr = str(p.state_abbr, 'state_abbr');
    if (stateAbbr !== 'CA') throw new Error('epa-tri state_abbr invalid');
    const facClosedInd = str(p.fac_closed_ind, 'fac_closed_ind');
    if (facClosedInd !== '0' && facClosedInd !== '1') throw new Error('epa-tri fac_closed_ind invalid');
    const epaRegistryId = str(p.epa_registry_id, 'epa_registry_id');
    if (!REGISTRY_RE.test(epaRegistryId)) throw new Error('epa-tri epa_registry_id invalid');
    entries.push({
      triFacilityId, facilityName: str(p.facility_name, 'facility_name'),
      cityName: str(p.city_name, 'city_name'), countyName: str(p.county_name, 'county_name'),
      stateAbbr, region: str(p.region, 'region'), facClosedInd, epaRegistryId,
    });
  }
  return { entries };
}
export function verifyEpaTriCatalogDraft(d: EpaTriCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'epa-tri') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== EPA_TRI_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('no total')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const ids = new Set(d.entries.map((e) => e.triFacilityId));
  if (ids.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!TRI_ID_RE.test(e.triFacilityId)) errors.push(`tri-id:${e.triFacilityId}`);
    if (!REGISTRY_RE.test(e.epaRegistryId)) errors.push(`registry:${e.triFacilityId}`);
    if (e.stateAbbr !== 'CA') errors.push(`state:${e.triFacilityId}`);
    if (e.facClosedInd !== '0' && e.facClosedInd !== '1') errors.push(`closed:${e.triFacilityId}`);
    if (!e.facilityName || !e.cityName || !e.countyName || !e.region) errors.push(`identity:${e.triFacilityId}`);
  }
  if (d.route !== 'gw_bus') errors.push('route');
  if (d.sendJudge !== 'pending' || d.baweiVerdict !== 'pending' || d.trueReadback !== 'pending') errors.push('pending-state');
  if (d.accepted !== false || d.price !== null) errors.push('accepted/price');
  if (d.cmd !== 'CMD20261225254') errors.push('cmd');
  if (d.status !== 'draft-not-sent') errors.push('status');
  return { ok: errors.length === 0, errors };
}

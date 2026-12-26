// 意义引擎第二百一十三门 ECCC 加拿大气候站目录
// 草案核(CMD254·liudi-real-s1m81-1225)
// 侦察真抓:ECCC GeoMet API(无 key)
// collections/climate-stations/items?limit=3&f=json
// numberMatched=8424 为接口给的气候站总数口径,
// limit=3 是查询量,样本前三非全部明细。
// 加拿大气候站目录域,与既有 canada-open-data-packages、
// brightsky-sources、nws-alerts、metno-locationforecast、
// celestrak-stations 等不同源,
// 已查实盘 207 件草案避重,
// 避重复门 96/138/139/143/145/172;
// 候选 datausa 404、spacex 超时、restcountries 301、
// quotable 空回复、spacedevs 429、le-systeme-solaire 401、
// binance 451、re3data 空回复、reliefweb 410 未绕行,
// dummyjson 为假数据不用。
// 样本只收 stationId/stationName/provinceCode/climateIdentifier,
// 不收 lat/lon/elevation/operator/date-range 明细;
// 许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface EcccClimateStationsEntry {
  stationId: number;
  stationName: string;
  provinceCode: string;
  climateIdentifier: string;
}
export interface EcccClimateStationsCatalogDraft {
  source: 'eccc-climate-stations'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: EcccClimateStationsEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const ECCC_CLIMATE_STATIONS_ENDPOINT = 'https://api.weather.gc.ca/collections/climate-stations/items?limit=3&f=json';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseEcccClimateStations(payload: unknown, limit = 3): { total: number | null; entries: EcccClimateStationsEntry[] } {
  const root = payload as Record<string, unknown> | null;
  const features = root?.features;
  if (!Array.isArray(features) || features.length === 0) throw new Error('eccc-climate-stations entries empty');
  const entries: EcccClimateStationsEntry[] = [];
  for (const item of features) {
    const f = item as Record<string, unknown>;
    const r = f?.properties as Record<string, unknown> | undefined;
    if (typeof r?.STN_ID !== 'number') throw new Error('eccc-climate-stations field invalid');
    if (typeof r?.STATION_NAME !== 'string' || !r.STATION_NAME) throw new Error('eccc-climate-stations field invalid');
    if (typeof r?.PROV_STATE_TERR_CODE !== 'string' || !r.PROV_STATE_TERR_CODE) throw new Error('eccc-climate-stations field invalid');
    if (typeof r?.CLIMATE_IDENTIFIER !== 'string' || !r.CLIMATE_IDENTIFIER) throw new Error('eccc-climate-stations field invalid');
    if (entries.length < limit) entries.push({ stationId: r.STN_ID, stationName: r.STATION_NAME, provinceCode: r.PROV_STATE_TERR_CODE, climateIdentifier: r.CLIMATE_IDENTIFIER });
    else break;
  }
  if (entries.length === 0) throw new Error('eccc-climate-stations entries empty');
  return { total: typeof root?.numberMatched === 'number' ? root.numberMatched : null, entries };
}
export function verifyEcccClimateStationsCatalogDraft(d: EcccClimateStationsCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'eccc-climate-stations') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== ECCC_CLIMATE_STATIONS_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== 8424) errors.push('totalResults');
  if (!d.totalResultsScope.includes('numberMatched')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const keys = new Set(d.entries.map((e) => e.stationId));
  if (keys.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.stationId || !e.stationName || !e.provinceCode || !e.climateIdentifier) errors.push(`field:${e.stationId}`);
    if ('LATITUDE' in e || 'LONGITUDE' in e || 'ELEVATION' in e) errors.push(`extra-detail:${e.stationId}`);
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

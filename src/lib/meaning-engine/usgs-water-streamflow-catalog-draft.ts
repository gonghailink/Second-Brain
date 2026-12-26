// 意义引擎第一百七十四门 USGS 水文站流量
// 草案核(CMD254·liudi-real-s2m32-1225)
// 侦察真抓:USGS 官方 NWIS Instantaneous Values 服务(无 key),
// waterservices.usgs.gov/nwis/iv/?format=json&sites=01646500,
// 01645000,01648000&parameterCd=00060;接口未给总数字段,
// totalResults=null 不垫数,本次实查 3 条 timeSeries,
// 样本前三非全部明细。美国官方水文流量域,与既有 USGS
// 地震目录(重复门143 dup 门5)/NOAA 潮汐/EA 洪水不同源,
// 已查实盘 168 件草案避重,避重复门 96/138/139/143/145/172。
// 候选 Art Institute 403、OpenAlex 429、ReliefWeb v2 403
// appname 未批、Census ACS 缺 key、Semantic Scholar 429、
// Openverse 429,均未绕。样本只收 siteName/siteCode/
// variableCode/latestValue/latestDateTime,不收 geoLocation/
// qualifiers/method/queryInfo;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface UsgsWaterStreamflowEntry {
  siteName: string; siteCode: string; variableCode: string;
  latestValue: string; latestDateTime: string;
}
export interface UsgsWaterStreamflowCatalogDraft {
  source: 'usgs-water-streamflow'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: UsgsWaterStreamflowEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const USGS_WATER_STREAMFLOW_ENDPOINT = 'https://waterservices.usgs.gov/nwis/iv/?format=json&sites=01646500,01645000,01648000&parameterCd=00060';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseUsgsWaterStreamflow(jsonText: string, limit = 3): { total: number | null; entries: UsgsWaterStreamflowEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('usgs-water-streamflow json invalid'); }
  const value = (root as Record<string, unknown>)?.value as Record<string, unknown> | undefined;
  if (!value || typeof value !== 'object' || !Array.isArray(value.timeSeries) || value.timeSeries.length === 0) {
    throw new Error('usgs-water-streamflow timeSeries invalid');
  }
  const entries: UsgsWaterStreamflowEntry[] = [];
  for (const item of value.timeSeries) {
    if (!item || typeof item !== 'object') throw new Error('usgs-water-streamflow entry invalid');
    const e = item as Record<string, unknown>;
    const sourceInfo = e.sourceInfo as Record<string, unknown> | undefined;
    const variable = e.variable as Record<string, unknown> | undefined;
    const siteCodeArr = sourceInfo?.siteCode as Array<Record<string, unknown>> | undefined;
    const variableCodeArr = variable?.variableCode as Array<Record<string, unknown>> | undefined;
    const valuesArr = e.values as Array<Record<string, unknown>> | undefined;
    const latestArr = valuesArr?.[0]?.value as Array<Record<string, unknown>> | undefined;
    const latest = latestArr?.[latestArr.length - 1];
    if (!sourceInfo || typeof sourceInfo.siteName !== 'string' || !sourceInfo.siteName
      || !Array.isArray(siteCodeArr) || typeof siteCodeArr[0]?.value !== 'string' || !siteCodeArr[0].value
      || !Array.isArray(variableCodeArr) || typeof variableCodeArr[0]?.value !== 'string' || !variableCodeArr[0].value
      || !latest || typeof latest.value !== 'string' || !latest.value
      || typeof latest.dateTime !== 'string' || !latest.dateTime) {
      throw new Error('usgs-water-streamflow field invalid');
    }
    if (entries.length < limit) {
      entries.push({
        siteName: sourceInfo.siteName,
        siteCode: siteCodeArr[0].value as string,
        variableCode: variableCodeArr[0].value as string,
        latestValue: latest.value,
        latestDateTime: latest.dateTime,
      });
    }
  }
  return { total: null, entries };
}
export function verifyUsgsWaterStreamflowCatalogDraft(d: UsgsWaterStreamflowCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'usgs-water-streamflow') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== USGS_WATER_STREAMFLOW_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('00060')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.siteCode));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.siteName || !e.siteCode || e.variableCode !== '00060' || !e.latestValue || !e.latestDateTime) errors.push(`field:${e.siteCode}`);
    if ('geoLocation' in e || 'qualifiers' in e || 'method' in e) errors.push(`extra-detail:${e.siteCode}`);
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

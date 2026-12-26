// 意义引擎第一百七十一门日本气象厅东京预报
// 草案核(CMD254·liudi-real-s2m28-1225)
// 侦察真抓:日本气象厅(JMA)官方预报 JSON(无 key),
// bosai/forecast/data/forecast/130000.json(东京);接口
// 未给总数字段,totalResults=null 不垫数,本次 2 份报告、
// 首份首时序实查 4 区,样本前三非全部明细。
// 日本官方天气预报域,与既有 HKO 香港雨量/met.no 预报/
// NWS 警报/AWC METAR 不同源,已查实盘 165 件草案避重,
// 避重复门 96/138/139/143/145。候选 Openverse 429、
// Census ACS 缺 key、REST Countries v3.1 已弃用,均未绕。
// 样本只收 areaName/areaCode/weatherCodes,不收
// weathers/winds/waves/pops/temps;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface JmaForecastEntry {
  areaName: string; areaCode: string; weatherCodes: string[];
}
export interface JmaForecastCatalogDraft {
  source: 'jma-forecast'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: JmaForecastEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const JMA_FORECAST_ENDPOINT = 'https://www.jma.go.jp/bosai/forecast/data/forecast/130000.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseJmaForecast(jsonText: string, limit = 3): { total: number | null; entries: JmaForecastEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('jma-forecast json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('jma-forecast root invalid');
  const first = root[0] as Record<string, unknown>;
  if (!first || typeof first !== 'object' || !Array.isArray(first.timeSeries) || first.timeSeries.length === 0) {
    throw new Error('jma-forecast timeSeries invalid');
  }
  const series = first.timeSeries[0] as Record<string, unknown>;
  if (!series || typeof series !== 'object' || !Array.isArray(series.areas) || series.areas.length === 0) {
    throw new Error('jma-forecast areas invalid');
  }
  const entries: JmaForecastEntry[] = [];
  for (const item of series.areas) {
    if (!item || typeof item !== 'object') throw new Error('jma-forecast entry invalid');
    const e = item as Record<string, unknown>;
    const area = e.area as Record<string, unknown> | undefined;
    if (!area || typeof area.name !== 'string' || !area.name
      || typeof area.code !== 'string' || !area.code
      || !Array.isArray(e.weatherCodes) || e.weatherCodes.length === 0
      || !e.weatherCodes.every((c) => typeof c === 'string' && c.length > 0)) {
      throw new Error('jma-forecast field invalid');
    }
    if (entries.length < limit) {
      entries.push({ areaName: area.name, areaCode: area.code, weatherCodes: [...e.weatherCodes] });
    }
  }
  return { total: null, entries };
}
export function verifyJmaForecastCatalogDraft(d: JmaForecastCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'jma-forecast') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== JMA_FORECAST_ENDPOINT) errors.push('endpoint');
  if (d.httpStatus !== 200) errors.push('httpStatus');
  if (!SHA256_RE.test(d.sha256)) errors.push('sha256');
  if (d.bytes <= 0) errors.push('bytes');
  if (d.auth !== 'no-key') errors.push('auth');
  if (d.totalResults !== null) errors.push('totalResults');
  if (!d.totalResultsScope.includes('130000')) errors.push('totalResultsScope');
  if (d.sampleCount !== d.entries.length || d.sampleCount === 0) errors.push('sampleCount');
  const codes = new Set(d.entries.map((e) => e.areaCode));
  if (codes.size !== d.entries.length) errors.push('entry-duplicate');
  for (const e of d.entries) {
    if (!e.areaName || !e.areaCode || !Array.isArray(e.weatherCodes) || e.weatherCodes.length === 0) errors.push(`field:${e.areaCode}`);
    if ('weathers' in e || 'winds' in e || 'waves' in e || 'pops' in e || 'temps' in e) errors.push(`extra-detail:${e.areaCode}`);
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

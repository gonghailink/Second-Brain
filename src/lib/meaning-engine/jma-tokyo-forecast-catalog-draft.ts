// 意义引擎第一百七十二门日本气象厅东京预报
// 草案核(CMD254·liudi-real-s6k33-1225)
// 侦察真抓:日本气象厅(JMA)官方 bosai 预报 JSON
// (无 key),forecast/130000.json 东京地方;接口未给
// 总数字段,totalResults=null 不垫数,本次首报
// timeSeries[0].areas 实查 4 区,样本前三非全部明细。
// 日本官方天气预报域,与既有 met.no 预报/NWS 警报/
// HKO 雨量/AWC METAR 不同源,已查实盘 165 件草案
// 避重,避重复门 96/138/139/143/145。
// 样本只收 areaName/areaCode/weatherCode,不收
// weathers/winds/waves 明细;许可未核、商用不假设,
// 送判/八维/真读恒 pending。
export interface JmaTokyoForecastEntry {
  areaName: string; areaCode: string; weatherCode: string;
}
export interface JmaTokyoForecastCatalogDraft {
  source: 'jma-tokyo-forecast'; door: 'official-open-api'; endpoint: string;
  query: string; fetchedAt: string; httpStatus: number; bytes: number;
  sha256: string; auth: string; totalResults: number | null;
  totalResultsScope: string; sampleCount: number;
  entries: JmaTokyoForecastEntry[];
  license: 'unchecked'; commercialAssumed: false; delivered: false;
  route: 'gw_bus'; sendJudge: 'pending'; baweiVerdict: 'pending';
  trueReadback: 'pending'; accepted: false; price: null;
  cmd: 'CMD20261225254'; status: 'draft-not-sent'; note: string;
}
export const JMA_TOKYO_FORECAST_ENDPOINT = 'https://www.jma.go.jp/bosai/forecast/data/forecast/130000.json';
const SHA256_RE = /^[0-9a-f]{64}$/;
export function parseJmaTokyoForecast(jsonText: string, limit = 3): { total: number | null; entries: JmaTokyoForecastEntry[] } {
  let root: unknown;
  try { root = JSON.parse(jsonText); } catch { throw new Error('jma-tokyo-forecast json invalid'); }
  if (!Array.isArray(root) || root.length === 0) throw new Error('jma-tokyo-forecast root invalid');
  const first = root[0] as Record<string, unknown>;
  const series = first.timeSeries as unknown[] | undefined;
  if (!Array.isArray(series) || series.length === 0) throw new Error('jma-tokyo-forecast series invalid');
  const areas = (series[0] as Record<string, unknown>).areas as unknown[] | undefined;
  if (!Array.isArray(areas) || areas.length === 0) throw new Error('jma-tokyo-forecast areas invalid');
  const entries: JmaTokyoForecastEntry[] = [];
  for (const item of areas) {
    if (!item || typeof item !== 'object') throw new Error('jma-tokyo-forecast entry invalid');
    const e = item as Record<string, unknown>;
    const area = e.area as Record<string, unknown> | undefined;
    const codes = e.weatherCodes as unknown[] | undefined;
    if (!area || typeof area.name !== 'string' || !area.name
      || typeof area.code !== 'string' || !area.code
      || !Array.isArray(codes) || typeof codes[0] !== 'string' || !codes[0]) {
      throw new Error('jma-tokyo-forecast field invalid');
    }
    if (entries.length < limit) {
      entries.push({ areaName: area.name, areaCode: area.code, weatherCode: codes[0] });
    }
  }
  return { total: null, entries };
}
export function verifyJmaTokyoForecastCatalogDraft(d: JmaTokyoForecastCatalogDraft): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (d.source !== 'jma-tokyo-forecast') errors.push('source');
  if (d.door !== 'official-open-api') errors.push('door');
  if (d.endpoint !== JMA_TOKYO_FORECAST_ENDPOINT) errors.push('endpoint');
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
    if (!e.areaName || !e.areaCode || !e.weatherCode) errors.push(`field:${e.areaCode}`);
    if ('weathers' in e || 'winds' in e || 'waves' in e) errors.push(`extra-detail:${e.areaCode}`);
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

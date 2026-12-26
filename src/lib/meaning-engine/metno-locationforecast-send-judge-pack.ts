// 意义引擎第四十五门 MET Norway Locationforecast 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2ax-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=84 为 lat=59.91/lon=10.75 单点预报 timeseries 清单口径，
// 非全部地点/全部气象数据；样本为预报快照非实测；样本条目无机构字段，
// 机构归属诚实 pending 不垫数；许可未核恒 pending，商用不假设。
import {
  validateMetnoLocationforecastCatalogCard,
  type MetnoLocationforecastCatalogCard,
} from './metno-locationforecast-catalog-card';
import {
  METNO_LOCATIONFORECAST_ENDPOINT,
  type MetnoForecastEntry,
} from './metno-locationforecast-catalog-draft';
export type MetnoLocationforecastSendJudgeState = 'pending' | 'ready';
export type MetnoLocationforecastDimState = 'pass' | 'pending' | 'fail';
export interface MetnoLocationforecastBaweiDim { dim: string; state: MetnoLocationforecastDimState; evidence: string; missing: string | null; }
export interface MetnoLocationforecastBaweiInitialVerdict {
  source: 'metno-locationforecast'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MetnoLocationforecastBaweiDim[]; verdict: MetnoLocationforecastDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MetnoLocationforecastSendJudgePack {
  kind: 'metno-locationforecast-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'metno-locationforecast'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MetnoForecastEntry[]; baweiInitial: MetnoLocationforecastBaweiInitialVerdict;
}
export function transitionMetnoLocationforecastSendJudge(
  from: MetnoLocationforecastSendJudgeState, to: MetnoLocationforecastSendJudgeState,
): MetnoLocationforecastSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`metno-locationforecast sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMetnoLocationforecastBaweiInitial(
  card: MetnoLocationforecastCatalogCard,
): MetnoLocationforecastBaweiInitialVerdict {
  const c = validateMetnoLocationforecastCatalogCard(card);
  const e = c.entries;
  const dims: MetnoLocationforecastBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(预报快照,样本时次逐条登记,非实测)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 time/温度/风速/湿度/symbolCode,无机构字段,不拿 api.met.no 托管域名垫数',
      missing: '待补:MET Norway(Norwegian Meteorological Institute)机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === METNO_LOCATIONFORECAST_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(Oslo单点timeseries清单口径非全部地点)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:MET Norway Weather API 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'MET官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.met.no/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => !!x.time && Number.isFinite(x.airTemperature) && x.windSpeed >= 0 && x.relativeHumidity >= 0 && x.relativeHumidity <= 100 && !!x.symbolCode) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.time}:${x.airTemperature}C:${x.symbolCode}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读预报原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'metno-locationforecast', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMetnoLocationforecastSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MetnoLocationforecastSendJudgePack {
  const c = validateMetnoLocationforecastCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('metno-locationforecast catalog sha256 mismatch');
  }
  const baweiInitial = judgeMetnoLocationforecastBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`metno-locationforecast bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'metno-locationforecast-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionMetnoLocationforecastSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'metno-locationforecast', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.time) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MetnoLocationforecastCatalogCard };

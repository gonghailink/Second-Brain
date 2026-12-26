// 意义引擎第一百七十七门 data.gov.sg 新加坡气温目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m34-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段 totalResults=null 不垫数，本次实查 18 站、
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收经纬度/deviceId 明细。
import {
  validateDatagovsgAirTemperatureCatalogCard,
  type DatagovsgAirTemperatureCatalogCard,
} from './datagovsg-air-temperature-catalog-card';
import {
  DATAGOVSG_AIR_TEMPERATURE_ENDPOINT,
  type DatagovsgAirTemperatureEntry,
} from './datagovsg-air-temperature-catalog-draft';
export type DatagovsgAirTemperatureSendJudgeState = 'pending' | 'ready';
export type DatagovsgAirTemperatureDimState = 'pass' | 'pending' | 'fail';
export interface DatagovsgAirTemperatureBaweiDim { dim: string; state: DatagovsgAirTemperatureDimState; evidence: string; missing: string | null; }
export interface DatagovsgAirTemperatureBaweiInitialVerdict {
  source: 'datagovsg-air-temperature'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DatagovsgAirTemperatureBaweiDim[]; verdict: DatagovsgAirTemperatureDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DatagovsgAirTemperatureSendJudgePack {
  kind: 'datagovsg-air-temperature-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'datagovsg-air-temperature'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DatagovsgAirTemperatureEntry[]; baweiInitial: DatagovsgAirTemperatureBaweiInitialVerdict;
}
export function transitionDatagovsgAirTemperatureSendJudge(
  from: DatagovsgAirTemperatureSendJudgeState, to: DatagovsgAirTemperatureSendJudgeState,
): DatagovsgAirTemperatureSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`datagovsg-air-temperature sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDatagovsgAirTemperatureBaweiInitial(
  card: DatagovsgAirTemperatureCatalogCard,
): DatagovsgAirTemperatureBaweiInitialVerdict {
  const c = validateDatagovsgAirTemperatureCatalogCard(card);
  const e = c.entries;
  const dims: DatagovsgAirTemperatureBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api-open.data.gov.sg 新加坡政府开放 API 服务,运营机构归属未核,不拿域名垫数',
      missing: '待补:data.gov.sg / 新加坡政府运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DATAGOVSG_AIR_TEMPERATURE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段不垫数,本次实查 18 站,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,data.gov.sg 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:data.gov.sg 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'data.gov.sg官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api-open.data.gov.sg/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^S\d+$/.test(x.stationId)
        && !!x.stationName && typeof x.value === 'number' && Number.isFinite(x.value)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.stationId}:${x.value}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 data.gov.sg 气温原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'datagovsg-air-temperature', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDatagovsgAirTemperatureSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DatagovsgAirTemperatureSendJudgePack {
  const c = validateDatagovsgAirTemperatureCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('datagovsg-air-temperature catalog sha256 mismatch');
  }
  const baweiInitial = judgeDatagovsgAirTemperatureBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`datagovsg-air-temperature bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'datagovsg-air-temperature-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionDatagovsgAirTemperatureSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'datagovsg-air-temperature', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.stationId}:${x.value}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DatagovsgAirTemperatureCatalogCard };

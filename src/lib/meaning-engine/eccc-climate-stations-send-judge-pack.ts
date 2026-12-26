// 意义引擎第二百一十三门 ECCC 加拿大气候站目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m82-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// numberMatched=8424 为接口气候站总数口径，limit=3 是查询量，
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 lat/lon/elevation 明细字段。
import {
  validateEcccClimateStationsCatalogCard,
  type EcccClimateStationsCatalogCard,
} from './eccc-climate-stations-catalog-card';
import {
  ECCC_CLIMATE_STATIONS_ENDPOINT,
  type EcccClimateStationsEntry,
} from './eccc-climate-stations-catalog-draft';
export type EcccClimateStationsSendJudgeState = 'pending' | 'ready';
export type EcccClimateStationsDimState = 'pass' | 'pending' | 'fail';
export interface EcccClimateStationsBaweiDim { dim: string; state: EcccClimateStationsDimState; evidence: string; missing: string | null; }
export interface EcccClimateStationsBaweiInitialVerdict {
  source: 'eccc-climate-stations'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EcccClimateStationsBaweiDim[]; verdict: EcccClimateStationsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EcccClimateStationsSendJudgePack {
  kind: 'eccc-climate-stations-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'eccc-climate-stations'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: EcccClimateStationsEntry[]; baweiInitial: EcccClimateStationsBaweiInitialVerdict;
}
export function transitionEcccClimateStationsSendJudge(
  from: EcccClimateStationsSendJudgeState, to: EcccClimateStationsSendJudgeState,
): EcccClimateStationsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`eccc-climate-stations sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEcccClimateStationsBaweiInitial(
  card: EcccClimateStationsCatalogCard,
): EcccClimateStationsBaweiInitialVerdict {
  const c = validateEcccClimateStationsCatalogCard(card);
  const e = c.entries;
  const dims: EcccClimateStationsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.weather.gc.ca GeoMet 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:ECCC GeoMet API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ECCC_CLIMATE_STATIONS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=8424(numberMatched 口径、limit=3 查询量、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,ECCC 气候站数据许可与再分发口径未核,不作商用假设',
      missing: '待补:ECCC 气候站数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ECCC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.weather.gc.ca') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.stationName.length > 0 && x.climateIdentifier.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.stationId}:${x.stationName}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 api.weather.gc.ca 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'eccc-climate-stations', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEcccClimateStationsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EcccClimateStationsSendJudgePack {
  const c = validateEcccClimateStationsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('eccc-climate-stations catalog sha256 mismatch');
  }
  const baweiInitial = judgeEcccClimateStationsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`eccc-climate-stations bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'eccc-climate-stations-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionEcccClimateStationsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'eccc-climate-stations', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.stationId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EcccClimateStationsCatalogCard };

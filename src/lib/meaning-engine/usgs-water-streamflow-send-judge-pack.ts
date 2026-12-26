// 意义引擎第一百七十四门 USGS 水文站流量目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m33-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数 totalResults=null 不垫数，本次实查 3 条 timeSeries，
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；许可
// unchecked 恒 pending，商用不假设；样本不收 geoLocation/
// qualifiers/method/queryInfo。
import {
  validateUsgsWaterStreamflowCatalogCard,
  type UsgsWaterStreamflowCatalogCard,
} from './usgs-water-streamflow-catalog-card';
import {
  USGS_WATER_STREAMFLOW_ENDPOINT,
  type UsgsWaterStreamflowEntry,
} from './usgs-water-streamflow-catalog-draft';
export type UsgsWaterStreamflowSendJudgeState = 'pending' | 'ready';
export type UsgsWaterStreamflowDimState = 'pass' | 'pending' | 'fail';
export interface UsgsWaterStreamflowBaweiDim { dim: string; state: UsgsWaterStreamflowDimState; evidence: string; missing: string | null; }
export interface UsgsWaterStreamflowBaweiInitialVerdict {
  source: 'usgs-water-streamflow'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UsgsWaterStreamflowBaweiDim[]; verdict: UsgsWaterStreamflowDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UsgsWaterStreamflowSendJudgePack {
  kind: 'usgs-water-streamflow-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'usgs-water-streamflow'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UsgsWaterStreamflowEntry[]; baweiInitial: UsgsWaterStreamflowBaweiInitialVerdict;
}
export function transitionUsgsWaterStreamflowSendJudge(
  from: UsgsWaterStreamflowSendJudgeState, to: UsgsWaterStreamflowSendJudgeState,
): UsgsWaterStreamflowSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`usgs-water-streamflow sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUsgsWaterStreamflowBaweiInitial(
  card: UsgsWaterStreamflowCatalogCard,
): UsgsWaterStreamflowBaweiInitialVerdict {
  const c = validateUsgsWaterStreamflowCatalogCard(card);
  const e = c.entries;
  const dims: UsgsWaterStreamflowBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 waterservices.usgs.gov 官方 NWIS 服务,运营机构归属未核,不拿域名垫数',
      missing: '待补:USGS NWIS 水文服务运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === USGS_WATER_STREAMFLOW_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,实查3条timeSeries,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 NWIS 服务,水文流量数据许可/再分发口径未核,不作商用假设',
      missing: '待补:USGS NWIS 水文流量数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'USGS水文官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://waterservices.usgs.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.siteName.length > 0
        && x.siteCode.length > 0 && x.variableCode === '00060'
        && x.latestValue.length > 0 && x.latestDateTime.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.siteCode}:${x.siteName}:${x.latestValue}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 USGS 水文原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'usgs-water-streamflow', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUsgsWaterStreamflowSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UsgsWaterStreamflowSendJudgePack {
  const c = validateUsgsWaterStreamflowCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('usgs-water-streamflow catalog sha256 mismatch');
  }
  const baweiInitial = judgeUsgsWaterStreamflowBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`usgs-water-streamflow bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'usgs-water-streamflow-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionUsgsWaterStreamflowSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'usgs-water-streamflow', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.siteCode}:${x.siteName}:${x.latestValue}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UsgsWaterStreamflowCatalogCard };

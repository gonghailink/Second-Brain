// 意义引擎第一百一十九门 Sunrise-Sunset 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3h6-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数 totalResults=null 不垫数，样本为 London 单点 2026-12-25 三事件，
// 非全部地点/日期明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构
// 核查）；许可 unchecked 恒 pending，商用不假设；
// 样本只收 event/time/dayLengthSeconds/status/tzid。
import {
  validateSunriseSunsetCatalogCard,
  type SunriseSunsetCatalogCard,
} from './sunrisesunset-solar-catalog-card';
import {
  SUNRISESUNSET_ENDPOINT,
  type SunriseSunsetEvent,
} from './sunrisesunset-solar-catalog-draft';
export type SunriseSunsetSendJudgeState = 'pending' | 'ready';
export type SunriseSunsetDimState = 'pass' | 'pending' | 'fail';
export interface SunriseSunsetBaweiDim { dim: string; state: SunriseSunsetDimState; evidence: string; missing: string | null; }
export interface SunriseSunsetBaweiInitialVerdict {
  source: 'sunrisesunset-solar'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: SunriseSunsetBaweiDim[]; verdict: SunriseSunsetDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface SunriseSunsetSendJudgePack {
  kind: 'sunrisesunset-solar-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'sunrisesunset-solar'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: SunriseSunsetEvent[]; baweiInitial: SunriseSunsetBaweiInitialVerdict;
}
export function transitionSunriseSunsetSendJudge(
  from: SunriseSunsetSendJudgeState, to: SunriseSunsetSendJudgeState,
): SunriseSunsetSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`sunrisesunset-solar sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeSunriseSunsetBaweiInitial(
  card: SunriseSunsetCatalogCard,
): SunriseSunsetBaweiInitialVerdict {
  const c = validateSunriseSunsetCatalogCard(card);
  const e = c.entries;
  const dims: SunriseSunsetBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.sunrise-sunset.org json API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Sunrise-Sunset 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === SUNRISESUNSET_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,London单点三事件非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Sunrise-Sunset 太阳事件时刻许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Sunrise-Sunset官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.sunrise-sunset.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.status === 'OK' && x.tzid === 'UTC'
        && x.dayLengthSeconds === 28236 && !Number.isNaN(Date.parse(x.time))) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.event}:${x.time}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Sunrise-Sunset 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'sunrisesunset-solar', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildSunriseSunsetSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): SunriseSunsetSendJudgePack {
  const c = validateSunriseSunsetCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('sunrisesunset-solar catalog sha256 mismatch');
  }
  const baweiInitial = judgeSunriseSunsetBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`sunrisesunset-solar bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'sunrisesunset-solar-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionSunriseSunsetSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'sunrisesunset-solar', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.event}:${x.time}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { SunriseSunsetCatalogCard };

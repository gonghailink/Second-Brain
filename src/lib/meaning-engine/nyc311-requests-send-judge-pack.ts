// 意义引擎第一百三十七门纽约市 311 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2k4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 列表接口未给总数，totalResults=null 诚实不垫数，样本前三条非全部请求明细；
// 机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可 unchecked 恒 pending，商用不假设；样本只收六字段不收地址明细。
import {
  validateNyc311CatalogCard,
  type Nyc311CatalogCard,
} from './nyc311-requests-catalog-card';
import {
  NYC311_ENDPOINT,
  type Nyc311Entry,
} from './nyc311-requests-catalog-draft';
export type Nyc311SendJudgeState = 'pending' | 'ready';
export type Nyc311DimState = 'pass' | 'pending' | 'fail';
export interface Nyc311BaweiDim { dim: string; state: Nyc311DimState; evidence: string; missing: string | null; }
export interface Nyc311BaweiInitialVerdict {
  source: 'nyc311-requests'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: Nyc311BaweiDim[]; verdict: Nyc311DimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface Nyc311SendJudgePack {
  kind: 'nyc311-requests-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nyc311-requests'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number | null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: Nyc311Entry[]; baweiInitial: Nyc311BaweiInitialVerdict;
}
export function transitionNyc311SendJudge(
  from: Nyc311SendJudgeState, to: Nyc311SendJudgeState,
): Nyc311SendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nyc311 sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNyc311BaweiInitial(
  card: Nyc311CatalogCard,
): Nyc311BaweiInitialVerdict {
  const c = validateNyc311CatalogCard(card);
  const e = c.entries;
  const dims: Nyc311BaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 data.cityofnewyork.us Socrata,运营机构归属未核,不拿域名垫数',
      missing: '待补:NYC Open Data 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NYC311_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(列表接口未给总数不垫数,样本前三条非全部请求明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:NYC 311 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NYC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.cityofnewyork.us/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.uniqueKey.length > 0 && x.complaintType.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.uniqueKey).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 NYC 311 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nyc311-requests', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNyc311SendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): Nyc311SendJudgePack {
  const c = validateNyc311CatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nyc311 catalog sha256 mismatch');
  }
  const baweiInitial = judgeNyc311BaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nyc311 bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nyc311-requests-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionNyc311SendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nyc311-requests', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.uniqueKey) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { Nyc311CatalogCard };

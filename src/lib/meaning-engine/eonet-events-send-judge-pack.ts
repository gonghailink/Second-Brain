// 意义引擎第一百六十门 EONET 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k22-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给开放事件总数 totalResults=null 不垫数，样本前三条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 geometry/坐标/量级/描述/来源网址。
import {
  validateEonetCatalogCard,
  type EonetCatalogCard,
} from './eonet-events-catalog-card';
import {
  EONET_ENDPOINT,
  type EonetEntry,
} from './eonet-events-catalog-draft';
export type EonetSendJudgeState = 'pending' | 'ready';
export type EonetDimState = 'pass' | 'pending' | 'fail';
export interface EonetBaweiDim { dim: string; state: EonetDimState; evidence: string; missing: string | null; }
export interface EonetBaweiInitialVerdict {
  source: 'eonet-events'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EonetBaweiDim[]; verdict: EonetDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EonetSendJudgePack {
  kind: 'eonet-events-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'eonet-events'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EonetEntry[]; baweiInitial: EonetBaweiInitialVerdict;
}
export function transitionEonetSendJudge(
  from: EonetSendJudgeState, to: EonetSendJudgeState,
): EonetSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`eonet-events sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEonetBaweiInitial(
  card: EonetCatalogCard,
): EonetBaweiInitialVerdict {
  const c = validateEonetCatalogCard(card);
  const e = c.entries;
  const dims: EonetBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 eonet.gsfc.nasa.gov 官方 API v3,运营机构归属未核,不拿域名垫数',
      missing: '待补:EONET 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === EONET_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给开放事件总数,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,自然事件数据许可/再分发口径未核,不作商用假设',
      missing: '待补:EONET 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'EONET官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://eonet.gsfc.nasa.gov/api/v3/events') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id.length > 0
        && x.title.length > 0 && x.categoryId.length > 0 && x.sourceId.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.title}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 EONET 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'eonet-events', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEonetSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EonetSendJudgePack {
  const c = validateEonetCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('eonet-events catalog sha256 mismatch');
  }
  const baweiInitial = judgeEonetBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`eonet-events bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'eonet-events-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionEonetSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'eonet-events', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.title}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EonetCatalogCard };

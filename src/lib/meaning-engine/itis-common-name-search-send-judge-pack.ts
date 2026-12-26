// 意义引擎第一百七十九门 ITIS 俗名检索目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k45-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段 totalResults=null 不垫数，实查 commonNames 85 条
// (srchKey=trout 检索口径、非 ITIS 全集)，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收 class 等明细。
import {
  validateItisCommonNameSearchCatalogCard,
  type ItisCommonNameSearchCatalogCard,
} from './itis-common-name-search-catalog-card';
import {
  ITIS_COMMON_NAME_SEARCH_ENDPOINT,
  type ItisCommonNameSearchEntry,
} from './itis-common-name-search-catalog-draft';
export type ItisCommonNameSearchSendJudgeState = 'pending' | 'ready';
export type ItisCommonNameSearchDimState = 'pass' | 'pending' | 'fail';
export interface ItisCommonNameSearchBaweiDim { dim: string; state: ItisCommonNameSearchDimState; evidence: string; missing: string | null; }
export interface ItisCommonNameSearchBaweiInitialVerdict {
  source: 'itis-common-name-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ItisCommonNameSearchBaweiDim[]; verdict: ItisCommonNameSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ItisCommonNameSearchSendJudgePack {
  kind: 'itis-common-name-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'itis-common-name-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ItisCommonNameSearchEntry[]; baweiInitial: ItisCommonNameSearchBaweiInitialVerdict;
}
export function transitionItisCommonNameSearchSendJudge(
  from: ItisCommonNameSearchSendJudgeState, to: ItisCommonNameSearchSendJudgeState,
): ItisCommonNameSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`itis-common-name-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeItisCommonNameSearchBaweiInitial(
  card: ItisCommonNameSearchCatalogCard,
): ItisCommonNameSearchBaweiInitialVerdict {
  const c = validateItisCommonNameSearchCatalogCard(card);
  const e = c.entries;
  const dims: ItisCommonNameSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 www.itis.gov ITIS 官方 WebService,运营机构归属未核,不拿域名垫数',
      missing: '待补:Integrated Taxonomic Information System 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ITIS_COMMON_NAME_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段不垫数,实查 commonNames 85 条 srchKey=trout 检索口径、非 ITIS 全集,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,ITIS 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:ITIS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'ITIS官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.itis.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.commonName.length > 0 && /^[0-9]+$/.test(x.tsn)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.commonName}|${x.tsn}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 ITIS 俗名检索原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'itis-common-name-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildItisCommonNameSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ItisCommonNameSearchSendJudgePack {
  const c = validateItisCommonNameSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('itis-common-name-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeItisCommonNameSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`itis-common-name-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'itis-common-name-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionItisCommonNameSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'itis-common-name-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.commonName}|${x.tsn}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ItisCommonNameSearchCatalogCard };

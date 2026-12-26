// 意义引擎第八十九门 HN 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2d1-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=132314 为 nbHits query=climate 查询口径，样本为第一页三条，
// 非全部 HN 帖子明细；机构归属未核诚实 pending 不垫数（不拿 endpoint
// 域名垫机构核查）；许可未核恒 pending，商用不假设；样本不收作者/url/正文。
import {
  validateHnCatalogCard,
  type HnCatalogCard,
} from './hn-algolia-search-catalog-card';
import {
  HN_ALGOLIA_SEARCH_ENDPOINT,
  type HnAlgoliaSearchEntry,
} from './hn-algolia-search-catalog-draft';
export type HnSendJudgeState = 'pending' | 'ready';
export type HnDimState = 'pass' | 'pending' | 'fail';
export interface HnBaweiDim { dim: string; state: HnDimState; evidence: string; missing: string | null; }
export interface HnBaweiInitialVerdict {
  source: 'hn-algolia-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: HnBaweiDim[]; verdict: HnDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface HnSendJudgePack {
  kind: 'hn-algolia-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'hn-algolia-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: HnAlgoliaSearchEntry[]; baweiInitial: HnBaweiInitialVerdict;
}
export function transitionHnSendJudge(
  from: HnSendJudgeState, to: HnSendJudgeState,
): HnSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`hn sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeHnBaweiInitial(
  card: HnCatalogCard,
): HnBaweiInitialVerdict {
  const c = validateHnCatalogCard(card);
  const e = c.entries;
  const dims: HnBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 hn.algolia.com 官方 HN Search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:HN/Algolia 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === HN_ALGOLIA_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(nbHits query=climate 查询口径,样本第一页三条非全部 HN 帖子明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:HN 检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'HN官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://hn.algolia.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9]+$/.test(x.objectID)
        && x.title.length > 0
        && Number.isInteger(x.points) && x.points >= 0
        && Number.isInteger(x.numComments) && x.numComments >= 0
        && !Number.isNaN(Date.parse(x.createdAt))
        && !('author' in x) && !('url' in x)) ? 'pass' : 'fail',
      evidence: `objectIDs=${e.map(x => x.objectID).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 HN 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'hn-algolia-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildHnSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): HnSendJudgePack {
  const c = validateHnCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('hn catalog sha256 mismatch');
  }
  const baweiInitial = judgeHnBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`hn bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'hn-algolia-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionHnSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'hn-algolia-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.objectID) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { HnCatalogCard };

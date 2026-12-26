// 意义引擎第七十三门 Wikipedia 条目搜索目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6c8-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=176726 为 srsearch=climate 查询口径，样本为第一页三条，
// 非全部条目明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名
// 垫机构核查）；许可未核恒 pending，商用不假设；样本不收 snippet 正文。
import {
  validateWikipediaSearchCatalogCard,
  type WikipediaSearchCatalogCard,
} from './wikipedia-search-catalog-card';
import {
  WIKIPEDIA_SEARCH_ENDPOINT,
  type WikipediaSearchEntry,
} from './wikipedia-search-catalog-draft';
export type WikipediaSearchSendJudgeState = 'pending' | 'ready';
export type WikipediaSearchDimState = 'pass' | 'pending' | 'fail';
export interface WikipediaSearchBaweiDim { dim: string; state: WikipediaSearchDimState; evidence: string; missing: string | null; }
export interface WikipediaSearchBaweiInitialVerdict {
  source: 'wikipedia-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: WikipediaSearchBaweiDim[]; verdict: WikipediaSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface WikipediaSearchSendJudgePack {
  kind: 'wikipedia-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'wikipedia-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: WikipediaSearchEntry[]; baweiInitial: WikipediaSearchBaweiInitialVerdict;
}
export function transitionWikipediaSearchSendJudge(
  from: WikipediaSearchSendJudgeState, to: WikipediaSearchSendJudgeState,
): WikipediaSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`wikipedia-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeWikipediaSearchBaweiInitial(
  card: WikipediaSearchCatalogCard,
): WikipediaSearchBaweiInitialVerdict {
  const c = validateWikipediaSearchCatalogCard(card);
  const e = c.entries;
  const dims: WikipediaSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 en.wikipedia.org 官方 MediaWiki API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Wikipedia 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === WIKIPEDIA_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(srsearch=climate 查询口径,样本第一页三条非全部条目明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,条目内容再分发/商用许可未核,不冒充商用可',
      missing: '待补:Wikipedia 条目许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Wikipedia官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://en.wikipedia.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.pageid) && x.pageid > 0
        && !!x.title
        && x.size >= 0
        && x.wordcount >= 0
        && !('snippet' in x)) ? 'pass' : 'fail',
      evidence: `titles=${e.map(x => x.title).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Wikipedia 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'wikipedia-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildWikipediaSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): WikipediaSearchSendJudgePack {
  const c = validateWikipediaSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('wikipedia-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeWikipediaSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`wikipedia-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'wikipedia-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionWikipediaSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'wikipedia-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.pageid) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { WikipediaSearchCatalogCard };

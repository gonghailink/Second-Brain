// 意义引擎第四十四门 Wikimedia Pageviews 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3az-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=1000 为 en.wikipedia all-access 2026-12-23 单日 top 清单口径，
// 非全部维基页面/全部阅读量；样本条目无机构字段，机构归属诚实 pending 不垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateWikimediaPageviewsCatalogCard,
  type WikimediaPageviewsCatalogCard,
} from './wikimedia-pageviews-catalog-card';
import {
  WIKIMEDIA_PAGEVIEWS_ENDPOINT,
  type WikimediaPageviewsEntry,
} from './wikimedia-pageviews-catalog-draft';
export type WikimediaPageviewsSendJudgeState = 'pending' | 'ready';
export type WikimediaPageviewsDimState = 'pass' | 'pending' | 'fail';
export interface WikimediaPageviewsBaweiDim { dim: string; state: WikimediaPageviewsDimState; evidence: string; missing: string | null; }
export interface WikimediaPageviewsBaweiInitialVerdict {
  source: 'wikimedia-pageviews'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: WikimediaPageviewsBaweiDim[]; verdict: WikimediaPageviewsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface WikimediaPageviewsSendJudgePack {
  kind: 'wikimedia-pageviews-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'wikimedia-pageviews'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: WikimediaPageviewsEntry[]; baweiInitial: WikimediaPageviewsBaweiInitialVerdict;
}
export function transitionWikimediaPageviewsSendJudge(
  from: WikimediaPageviewsSendJudgeState, to: WikimediaPageviewsSendJudgeState,
): WikimediaPageviewsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`wikimedia-pageviews sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeWikimediaPageviewsBaweiInitial(
  card: WikimediaPageviewsCatalogCard,
): WikimediaPageviewsBaweiInitialVerdict {
  const c = validateWikimediaPageviewsCatalogCard(card);
  const e = c.entries;
  const dims: WikimediaPageviewsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(阅读量为2026-12-23单日快照,rank/views逐条登记)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 article/views/rank,无机构字段,不拿 wikimedia.org 托管域名垫数',
      missing: '待补:Wikimedia Foundation 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === WIKIMEDIA_PAGEVIEWS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(en.wikipedia单日top清单口径非全部页面)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:Wikimedia Pageviews 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Wikimedia官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://wikimedia.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => !!x.article && Number.isInteger(x.views) && x.views > 0 && Number.isInteger(x.rank) && x.rank > 0) ? 'pass' : 'fail',
      evidence: `articles=${e.map(x => `${x.article}:rank${x.rank}:views${x.views}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读阅读量原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'wikimedia-pageviews', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildWikimediaPageviewsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): WikimediaPageviewsSendJudgePack {
  const c = validateWikimediaPageviewsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('wikimedia-pageviews catalog sha256 mismatch');
  }
  const baweiInitial = judgeWikimediaPageviewsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`wikimedia-pageviews bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'wikimedia-pageviews-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionWikimediaPageviewsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'wikimedia-pageviews', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.article) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { WikimediaPageviewsCatalogCard };

// 意义引擎第一百零四门 Spaceflight 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1g2-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=279 为 count、search=climate 查询口径，样本为第一页三条，
// 非全部文章明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设；样本只收
// id/title/newsSite/publishedAt/featured，不收
// authors/url/image_url/summary/launches/events。
import {
  validateSpaceflightArticlesCatalogCard,
  type SpaceflightArticlesCatalogCard,
} from './spaceflight-articles-catalog-card';
import {
  SPACEFLIGHT_ARTICLES_ENDPOINT,
  type SpaceflightArticleEntry,
} from './spaceflight-articles-catalog-draft';
export type SpaceflightArticlesSendJudgeState = 'pending' | 'ready';
export type SpaceflightArticlesDimState = 'pass' | 'pending' | 'fail';
export interface SpaceflightArticlesBaweiDim { dim: string; state: SpaceflightArticlesDimState; evidence: string; missing: string | null; }
export interface SpaceflightArticlesBaweiInitialVerdict {
  source: 'spaceflight-articles'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: SpaceflightArticlesBaweiDim[]; verdict: SpaceflightArticlesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface SpaceflightArticlesSendJudgePack {
  kind: 'spaceflight-articles-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'spaceflight-articles'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: SpaceflightArticleEntry[]; baweiInitial: SpaceflightArticlesBaweiInitialVerdict;
}
export function transitionSpaceflightArticlesSendJudge(
  from: SpaceflightArticlesSendJudgeState, to: SpaceflightArticlesSendJudgeState,
): SpaceflightArticlesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`spaceflight-articles sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeSpaceflightArticlesBaweiInitial(
  card: SpaceflightArticlesCatalogCard,
): SpaceflightArticlesBaweiInitialVerdict {
  const c = validateSpaceflightArticlesCatalogCard(card);
  const e = c.entries;
  const dims: SpaceflightArticlesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.spaceflightnewsapi.net 官方 v4 articles API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Spaceflight News API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === SPACEFLIGHT_ARTICLES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(count search=climate 查询口径,样本第一页三条非全部文章明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Spaceflight 文章检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Spaceflight官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.spaceflightnewsapi.net/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.id) && x.id > 0
        && x.title.length > 0 && x.newsSite.length > 0
        && !Number.isNaN(Date.parse(x.publishedAt)) && typeof x.featured === 'boolean'
        && !('authors' in x) && !('url' in x) && !('image_url' in x)
        && !('summary' in x) && !('launches' in x) && !('events' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Spaceflight 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'spaceflight-articles', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildSpaceflightArticlesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): SpaceflightArticlesSendJudgePack {
  const c = validateSpaceflightArticlesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('spaceflight-articles catalog sha256 mismatch');
  }
  const baweiInitial = judgeSpaceflightArticlesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`spaceflight-articles bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'spaceflight-articles-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionSpaceflightArticlesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'spaceflight-articles', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { SpaceflightArticlesCatalogCard };

// 意义引擎第九十五门 TVmaze 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6f3-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=10 为 q=climate 检索返回数组长度口径（接口未给 total 字段，
// 不冒充全部匹配总数），样本为清单前三条，非全部 TVmaze 节目明细；
// 机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可未核恒 pending，商用不假设；样本不收 summary/image/url/network。
import {
  validateTvmazeShowsCatalogCard,
  type TvmazeShowsCatalogCard,
} from './tvmaze-shows-search-catalog-card';
import {
  TVMAZE_SHOWS_SEARCH_ENDPOINT,
  type TvmazeShowEntry,
} from './tvmaze-shows-search-catalog-draft';
export type TvmazeShowsSendJudgeState = 'pending' | 'ready';
export type TvmazeShowsDimState = 'pass' | 'pending' | 'fail';
export interface TvmazeShowsBaweiDim { dim: string; state: TvmazeShowsDimState; evidence: string; missing: string | null; }
export interface TvmazeShowsBaweiInitialVerdict {
  source: 'tvmaze-shows-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: TvmazeShowsBaweiDim[]; verdict: TvmazeShowsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface TvmazeShowsSendJudgePack {
  kind: 'tvmaze-shows-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'tvmaze-shows-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: TvmazeShowEntry[]; baweiInitial: TvmazeShowsBaweiInitialVerdict;
}
export function transitionTvmazeShowsSendJudge(
  from: TvmazeShowsSendJudgeState, to: TvmazeShowsSendJudgeState,
): TvmazeShowsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`tvmaze-shows-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeTvmazeShowsBaweiInitial(
  card: TvmazeShowsCatalogCard,
): TvmazeShowsBaweiInitialVerdict {
  const c = validateTvmazeShowsCatalogCard(card);
  const e = c.entries;
  const dims: TvmazeShowsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.tvmaze.com 官方 search/shows API,运营机构归属未核,不拿域名垫数',
      missing: '待补:TVmaze 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === TVMAZE_SHOWS_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(q=climate 检索返回数组长度口径,接口未给 total 字段不冒充全部匹配总数,样本清单前三条非全部 TVmaze 节目明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:TVmaze 电视节目检索许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'TVmaze官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.tvmaze.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.id) && x.id > 0
        && x.name.length > 0 && x.type.length > 0 && x.language.length > 0 && x.status.length > 0
        && /^\d{4}-\d{2}-\d{2}$/.test(x.premiered)
        && !('summary' in x) && !('image' in x) && !('url' in x) && !('network' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 TVmaze 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'tvmaze-shows-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildTvmazeShowsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): TvmazeShowsSendJudgePack {
  const c = validateTvmazeShowsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('tvmaze-shows-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeTvmazeShowsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`tvmaze-shows-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'tvmaze-shows-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionTvmazeShowsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'tvmaze-shows-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { TvmazeShowsCatalogCard };

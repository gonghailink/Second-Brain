// 意义引擎第五十五门 DOAJ 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2bj-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=60686 为 total、title:climate 查询口径，样本为第一页三条，
// 非全部 DOAJ 文章明细；样本条目无 DOAJ 运营机构归属字段，机构归属未核
// 诚实 pending 不垫数；许可未核恒 pending，商用不假设；样本不收作者与摘要。
import {
  validateDoajArticlesCatalogCard,
  type DoajArticlesCatalogCard,
} from './doaj-articles-catalog-card';
import {
  DOAJ_ARTICLES_ENDPOINT,
  type DoajArticleEntry,
} from './doaj-articles-catalog-draft';
export type DoajSendJudgeState = 'pending' | 'ready';
export type DoajDimState = 'pass' | 'pending' | 'fail';
export interface DoajBaweiDim { dim: string; state: DoajDimState; evidence: string; missing: string | null; }
export interface DoajBaweiInitialVerdict {
  source: 'doaj-articles'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DoajBaweiDim[]; verdict: DoajDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DoajSendJudgePack {
  kind: 'doaj-articles-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'doaj-articles'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DoajArticleEntry[]; baweiInitial: DoajBaweiInitialVerdict;
}
export function transitionDoajSendJudge(
  from: DoajSendJudgeState, to: DoajSendJudgeState,
): DoajSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`doaj-articles sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDoajBaweiInitial(
  card: DoajArticlesCatalogCard,
): DoajBaweiInitialVerdict {
  const c = validateDoajArticlesCatalogCard(card);
  const e = c.entries;
  const dims: DoajBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目无 DOAJ 运营机构归属字段;不拿 doaj.org 托管域名垫数',
      missing: '待补:DOAJ 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DOAJ_ARTICLES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(total title:climate 查询口径,样本第一页三条非全部 DOAJ 文章明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,DOAJ 文章元数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:DOAJ 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'DOAJ官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://doaj.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9a-f]{32}$/.test(x.id)
        && !!x.title && Number.isInteger(x.year) && x.year > 0
        && !!x.journalTitle
        && (x.doi === null || x.doi.startsWith('10.'))
        && !('author' in x) && !('abstract' in x)) ? 'pass' : 'fail',
      evidence: `articleIds=${e.map(x => `${x.id}(${x.year} ${x.journalTitle})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 DOAJ 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'doaj-articles', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDoajSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DoajSendJudgePack {
  const c = validateDoajArticlesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('doaj-articles catalog sha256 mismatch');
  }
  const baweiInitial = judgeDoajBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`doaj-articles bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'doaj-articles-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionDoajSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'doaj-articles', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DoajArticlesCatalogCard };

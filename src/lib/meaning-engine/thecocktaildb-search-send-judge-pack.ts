// 意义引擎第一百一十五门 TheCocktailDB 鸡尾酒检索 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3h2-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=6 为 drinks 数组长度、s=margarita 查询口径，样本为返回清单前三条，
// 非全部鸡尾酒明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构
// 核查）；许可未核恒 pending，商用不假设；样本只收 idDrink/name/category/alcoholic/glass。
import {
  validateTheCocktailDbSearchCatalogCard,
  type TheCocktailDbSearchCatalogCard,
} from './thecocktaildb-search-catalog-card';
import {
  THECOCKTAILDB_SEARCH_ENDPOINT,
  type TheCocktailDbEntry,
} from './thecocktaildb-search-catalog-draft';
export type TheCocktailDbSearchSendJudgeState = 'pending' | 'ready';
export type TheCocktailDbSearchDimState = 'pass' | 'pending' | 'fail';
export interface TheCocktailDbSearchBaweiDim { dim: string; state: TheCocktailDbSearchDimState; evidence: string; missing: string | null; }
export interface TheCocktailDbSearchBaweiInitialVerdict {
  source: 'thecocktaildb-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: TheCocktailDbSearchBaweiDim[]; verdict: TheCocktailDbSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface TheCocktailDbSearchSendJudgePack {
  kind: 'thecocktaildb-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'thecocktaildb-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: TheCocktailDbEntry[]; baweiInitial: TheCocktailDbSearchBaweiInitialVerdict;
}
export function transitionTheCocktailDbSearchSendJudge(
  from: TheCocktailDbSearchSendJudgeState, to: TheCocktailDbSearchSendJudgeState,
): TheCocktailDbSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`thecocktaildb-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeTheCocktailDbSearchBaweiInitial(
  card: TheCocktailDbSearchCatalogCard,
): TheCocktailDbSearchBaweiInitialVerdict {
  const c = validateTheCocktailDbSearchCatalogCard(card);
  const e = c.entries;
  const dims: TheCocktailDbSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 thecocktaildb.com search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:TheCocktailDB 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === THECOCKTAILDB_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(drinks数组长度s=margarita查询口径,样本返回清单前三条非全部鸡尾酒明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:TheCocktailDB 鸡尾酒检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'TheCocktailDB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.thecocktaildb.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.idDrink.length > 0
        && x.name.length > 0 && x.category.length > 0 && x.alcoholic.length > 0 && x.glass.length > 0) ? 'pass' : 'fail',
      evidence: `drinks=${e.map(x => x.name).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 TheCocktailDB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'thecocktaildb-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildTheCocktailDbSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): TheCocktailDbSearchSendJudgePack {
  const c = validateTheCocktailDbSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('thecocktaildb-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeTheCocktailDbSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`thecocktaildb-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'thecocktaildb-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionTheCocktailDbSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'thecocktaildb-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.idDrink) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { TheCocktailDbSearchCatalogCard };

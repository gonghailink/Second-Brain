// 意义引擎第一百零五门 TheMealDB 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2f4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=25 为返回 meals 数组长度、s=chicken 查询口径，样本为清单前三条，
// 非全部食谱明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设；样本只收
// idMeal/strMeal/strCategory/strArea，不收
// strInstructions/strIngredient*/strMeasure*/strMealThumb/strYoutube。
import {
  validateTheMealDbSearchCatalogCard,
  type TheMealDbSearchCatalogCard,
} from './themealdb-search-catalog-card';
import {
  THEMEALDB_SEARCH_ENDPOINT,
  type TheMealDbEntry,
} from './themealdb-search-catalog-draft';
export type TheMealDbSearchSendJudgeState = 'pending' | 'ready';
export type TheMealDbSearchDimState = 'pass' | 'pending' | 'fail';
export interface TheMealDbSearchBaweiDim { dim: string; state: TheMealDbSearchDimState; evidence: string; missing: string | null; }
export interface TheMealDbSearchBaweiInitialVerdict {
  source: 'themealdb-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: TheMealDbSearchBaweiDim[]; verdict: TheMealDbSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface TheMealDbSearchSendJudgePack {
  kind: 'themealdb-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'themealdb-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: TheMealDbEntry[]; baweiInitial: TheMealDbSearchBaweiInitialVerdict;
}
export function transitionTheMealDbSearchSendJudge(
  from: TheMealDbSearchSendJudgeState, to: TheMealDbSearchSendJudgeState,
): TheMealDbSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`themealdb-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeTheMealDbSearchBaweiInitial(
  card: TheMealDbSearchCatalogCard,
): TheMealDbSearchBaweiInitialVerdict {
  const c = validateTheMealDbSearchCatalogCard(card);
  const e = c.entries;
  const dims: TheMealDbSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 www.themealdb.com 官方 search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:TheMealDB 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === THEMEALDB_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(返回 meals 数组长度 s=chicken 查询口径,样本清单前三条非全部食谱明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:TheMealDB 食谱检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'TheMealDB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.themealdb.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^\d+$/.test(x.idMeal)
        && x.strMeal.length > 0 && x.strCategory.length > 0 && x.strArea.length > 0
        && !('strInstructions' in x) && !('strMealThumb' in x) && !('strYoutube' in x)
        && !Object.keys(x).some((k) => k.startsWith('strIngredient') || k.startsWith('strMeasure'))) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.idMeal).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 TheMealDB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'themealdb-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildTheMealDbSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): TheMealDbSearchSendJudgePack {
  const c = validateTheMealDbSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('themealdb-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeTheMealDbSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`themealdb-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'themealdb-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionTheMealDbSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'themealdb-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.idMeal) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { TheMealDbSearchCatalogCard };

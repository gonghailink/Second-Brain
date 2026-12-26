// 意义引擎第二十七门 Open Food Facts 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1ai-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// count=34894 为 chocolates 品类查询口径非全部食品库；样本条目无运营机构字段，
// 机构归属诚实 pending 不拿 world.openfoodfacts.org 托管域名垫数；许可未核恒 pending。
import {
  validateOpenFoodFactsCatalogCard,
  type OpenFoodFactsCatalogCard,
} from './open-food-facts-catalog-card';
import {
  OPEN_FOOD_FACTS_ENDPOINT,
  type OpenFoodFactsEntry,
} from './open-food-facts-catalog-draft';
export type OpenFoodFactsSendJudgeState = 'pending' | 'ready';
export type OpenFoodFactsDimState = 'pass' | 'pending' | 'fail';
export interface OpenFoodFactsBaweiDim { dim: string; state: OpenFoodFactsDimState; evidence: string; missing: string | null; }
export interface OpenFoodFactsBaweiInitialVerdict {
  source: 'open-food-facts'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenFoodFactsBaweiDim[]; verdict: OpenFoodFactsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenFoodFactsSendJudgePack {
  kind: 'open-food-facts-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'open-food-facts'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OpenFoodFactsEntry[]; baweiInitial: OpenFoodFactsBaweiInitialVerdict;
}
export function transitionOpenFoodFactsSendJudge(
  from: OpenFoodFactsSendJudgeState, to: OpenFoodFactsSendJudgeState,
): OpenFoodFactsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`open-food-facts sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenFoodFactsBaweiInitial(
  card: OpenFoodFactsCatalogCard,
): OpenFoodFactsBaweiInitialVerdict {
  const c = validateOpenFoodFactsCatalogCard(card);
  const e = c.entries;
  const dims: OpenFoodFactsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 code/product_name/brands/nutriscore_grade,无运营机构字段,不拿托管域名垫数',
      missing: '待补:Open Food Facts 运营机构官方核查' },
    { dim: '可复现', state: c.endpoint === OPEN_FOOD_FACTS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(chocolates品类口径)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:Open Food Facts 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: '官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://world.openfoodfacts.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.brands.length > 0) ? 'pass' : 'fail',
      evidence: `codes=${e.map(x => x.code).join('/')} grades=${e.map(x => x.nutriscoreGrade).join('/')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读产品原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'open-food-facts', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenFoodFactsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenFoodFactsSendJudgePack {
  const c = validateOpenFoodFactsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('open-food-facts catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenFoodFactsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`open-food-facts bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'open-food-facts-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionOpenFoodFactsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'open-food-facts', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.code) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenFoodFactsCatalogCard };

// 意义引擎第一百零五门 TheMealDB 食谱检索真链总装核（CMD254·liudi-real-s2f6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 idMeal 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Terms 载免费 API 仅供开发项目、发布 app
// 至 appstore 须为付费订阅者、不得转售 API),attributionRequired=true
// (付费使用须提及数据来源),商用/付费停报掌舵人,不冒充已售卖/已验收;
// totalResults=25 为返回 meals 数组长度、s=chicken 查询口径,样本为
// 清单前三条,非全部食谱明细;样本只收 idMeal/strMeal/strCategory/
// strArea,不收 strInstructions/strIngredient*/strMeasure*/strMealThumb/
// strYoutube。真读 done=逐 idMeal 官方 lookup.php?i= 真抓 match 3/3,
// 清单复抓 sha 与目录卡全等,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateTheMealDbSearchCatalogCard, type TheMealDbSearchCatalogCard,
} from './themealdb-search-catalog-card';
import {
  buildTheMealDbSearchSendJudgePack, judgeTheMealDbSearchBaweiInitial,
  type TheMealDbSearchSendJudgePack, type TheMealDbSearchBaweiDim,
} from './themealdb-search-send-judge-pack';
import { judgeTheMealDbSearchBawei } from './themealdb-search-bawei-verdict';
import {
  validateTheMealDbSearchTrueReadback, type TheMealDbSearchTrueReadback,
} from './themealdb-search-true-readback';
import {
  validateTheMealDbSearchLicenseCheck, type TheMealDbSearchLicenseCheck,
} from './themealdb-search-license-check';

export type TheMealDbSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface TheMealDbSearchChainStage {
  stage: string; state: TheMealDbSearchChainStageState; evidence: string; pending: string | null;
}
export interface TheMealDbSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: TheMealDbSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface TheMealDbSearchTrueChain {
  source: 'themealdb-search'; kind: 'themealdb-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: TheMealDbSearchChainStage[];
  sendJudgePack: TheMealDbSearchSendJudgePack;
  bawei: TheMealDbSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface TheMealDbSearchTrueChainInput {
  catalog: TheMealDbSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleTheMealDbSearchTrueChain(
  input: TheMealDbSearchTrueChainInput,
): TheMealDbSearchTrueChain {
  const card = validateTheMealDbSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildTheMealDbSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: TheMealDbSearchTrueReadback | null = input.readback === undefined
    ? null : validateTheMealDbSearchTrueReadback(card, input.readback);
  const lic: TheMealDbSearchLicenseCheck | null = input.license === undefined
    ? null : validateTheMealDbSearchLicenseCheck(sha, input.license);
  let bawei: TheMealDbSearchChainBawei;
  if (rb && lic) {
    const v = judgeTheMealDbSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeTheMealDbSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('themealdb-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: TheMealDbSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(返回 meals 数组长度 s=chicken 查询口径,样本清单前三条非全部食谱明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-idMeal checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.idMeal).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 idMeal 官方 lookup.php?i= 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(免费 API 仅供开发项目,发布 app 至 appstore 须为付费订阅者,不得转售 API),attributionRequired=true(付费使用须提及数据来源),商用/付费停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'themealdb-search', kind: 'themealdb-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

// 意义引擎第一百一十五门 TheCocktailDB 鸡尾酒检索真链总装核（CMD254·liudi-real-s3h4-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 idDrink 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,测试钥匙仅开发/教育用途,公开上架生产钥匙须
// 付费 Premium——涉付费停报掌舵人,不开通;不得转售 API,无一揽子
// 商用再分发声明),attributionRequired=true(发布/展示须署名
// TheCocktailDB 为数据与图片来源),不冒充已售卖/已验收;
// totalResults=6(drinks 数组长度、s=margarita 查询口径,样本为返回
// 清单前三条,非全部鸡尾酒明细);样本只收
// idDrink/name/category/alcoholic/glass,instructions/ingredients/
// measures/thumb 不收。真读 done=清单复抓 sha 与目录卡全等+逐条
// lookup 真抓 match 3/3,不等于 gw 送判已回。chainClosed 只在
// delivered+八维pass+真读done 全齐才 true,未真送达前恒 false,
// 不垫数、不自销账。
import {
  validateTheCocktailDbSearchCatalogCard, type TheCocktailDbSearchCatalogCard,
} from './thecocktaildb-search-catalog-card';
import {
  buildTheCocktailDbSearchSendJudgePack, judgeTheCocktailDbSearchBaweiInitial,
  type TheCocktailDbSearchSendJudgePack, type TheCocktailDbSearchBaweiDim,
} from './thecocktaildb-search-send-judge-pack';
import { judgeTheCocktailDbSearchBawei } from './thecocktaildb-search-bawei-verdict';
import {
  validateTheCocktailDbSearchTrueReadback, type TheCocktailDbSearchTrueReadback,
} from './thecocktaildb-search-true-readback';
import {
  validateTheCocktailDbSearchLicenseCheck, type TheCocktailDbSearchLicenseCheck,
} from './thecocktaildb-search-license-check';

export type TheCocktailDbSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface TheCocktailDbSearchChainStage {
  stage: string; state: TheCocktailDbSearchChainStageState; evidence: string; pending: string | null;
}
export interface TheCocktailDbSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: TheCocktailDbSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface TheCocktailDbSearchTrueChain {
  source: 'thecocktaildb-search'; kind: 'thecocktaildb-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: TheCocktailDbSearchChainStage[];
  sendJudgePack: TheCocktailDbSearchSendJudgePack;
  bawei: TheCocktailDbSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface TheCocktailDbSearchTrueChainInput {
  catalog: TheCocktailDbSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleTheCocktailDbSearchTrueChain(
  input: TheCocktailDbSearchTrueChainInput,
): TheCocktailDbSearchTrueChain {
  const card = validateTheCocktailDbSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildTheCocktailDbSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: TheCocktailDbSearchTrueReadback | null = input.readback === undefined
    ? null : validateTheCocktailDbSearchTrueReadback(card, input.readback);
  const lic: TheCocktailDbSearchLicenseCheck | null = input.license === undefined
    ? null : validateTheCocktailDbSearchLicenseCheck(sha, input.license);
  let bawei: TheCocktailDbSearchChainBawei;
  if (rb && lic) {
    const v = judgeTheCocktailDbSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeTheCocktailDbSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('thecocktaildb-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: TheCocktailDbSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(drinks数组长度s=margarita查询口径,样本返回清单前三条非全部鸡尾酒明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-drink checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.idDrink).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐条官方 lookup 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(测试钥匙仅开发/教育用途,公开上架生产钥匙须付费 Premium,涉付费停报掌舵人不开通;不得转售 API,无一揽子商用再分发声明),attributionRequired=true(发布/展示须署名 TheCocktailDB 为数据与图片来源)']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'thecocktaildb-search', kind: 'thecocktaildb-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

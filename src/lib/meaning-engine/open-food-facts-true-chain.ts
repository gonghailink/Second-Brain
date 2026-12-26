// 意义引擎第二十七门 Open Food Facts 真链总装核（CMD254·liudi-real-s1ak-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 code 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (数据库 ODbL/内容 DbCL/图片 CC BY-SA,share-alike 义务,须署名
// attributionRequired=true,涉商用停报掌舵人;不冒充已售卖/已验收);
// totalResults=34894 为 chocolates 品类查询口径,非全部食品库。
// 真读 done=逐 code 官方真抓全字段 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateOpenFoodFactsCatalogCard, type OpenFoodFactsCatalogCard } from './open-food-facts-catalog-card';
import {
  buildOpenFoodFactsSendJudgePack, judgeOpenFoodFactsBaweiInitial,
  type OpenFoodFactsSendJudgePack, type OpenFoodFactsBaweiDim,
} from './open-food-facts-send-judge-pack';
import { judgeOpenFoodFactsBawei } from './open-food-facts-bawei-verdict';
import { validateOpenFoodFactsTrueReadback, type OpenFoodFactsTrueReadback } from './open-food-facts-true-readback';
import { validateOpenFoodFactsLicenseCheck, type OpenFoodFactsLicenseCheck } from './open-food-facts-license-check';

export type OpenFoodFactsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenFoodFactsChainStage {
  stage: string; state: OpenFoodFactsChainStageState; evidence: string; pending: string | null;
}
export interface OpenFoodFactsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenFoodFactsBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface OpenFoodFactsTrueChain {
  source: 'open-food-facts'; kind: 'open-food-facts-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OpenFoodFactsChainStage[];
  sendJudgePack: OpenFoodFactsSendJudgePack;
  bawei: OpenFoodFactsChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenFoodFactsTrueChainInput {
  catalog: OpenFoodFactsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenFoodFactsTrueChain(input: OpenFoodFactsTrueChainInput): OpenFoodFactsTrueChain {
  const card = validateOpenFoodFactsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpenFoodFactsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpenFoodFactsTrueReadback | null = input.readback === undefined
    ? null : validateOpenFoodFactsTrueReadback(card, input.readback);
  const lic: OpenFoodFactsLicenseCheck | null = input.license === undefined
    ? null : validateOpenFoodFactsLicenseCheck(sha, input.license);
  let bawei: OpenFoodFactsChainBawei;
  if (rb && lic) {
    const v = judgeOpenFoodFactsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenFoodFactsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('open-food-facts true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpenFoodFactsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(chocolates品类口径非全部食品库) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-code refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} codes=${rb.entries.map((e) => e.code).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 code 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:ODbL/DbCL checked-restricted,commercialAll=false,share-alike义务,须署名,涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'open-food-facts', kind: 'open-food-facts-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

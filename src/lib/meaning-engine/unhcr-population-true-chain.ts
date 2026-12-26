// 意义引擎第一百四十四门 UNHCR 难民人口真链总装核（CMD254·liudi-real-s1m3-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与来源国序 AFG/AIA/ALB(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅指本源
// CC BY 4.0 口径(checked),attributionRequired=true 须署名 UNHCR 并注明
// 改动,禁暗示背书、名称徽标不授权、第三方数据集例外另行治理,
// 不冒充已售卖/已验收;totalResults=null(接口 total=[] 未给总数不垫数,
// maxPages=69 分页口径非条目总数,样本前三来源国非全部明细);
// 样本只收 year/coo/cooName/refugees/asylumSeekers/idps,
// 不收 coa 明细/stateless/ooc/oip/hst。
// 真读 done=复抓 sha 与目录卡全等+三样本 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateUnhcrPopulationCatalogCard, type UnhcrPopulationCatalogCard,
} from './unhcr-population-catalog-card';
import {
  buildUnhcrPopulationSendJudgePack, judgeUnhcrPopulationBaweiInitial,
  type UnhcrPopulationSendJudgePack, type UnhcrPopulationBaweiDim,
} from './unhcr-population-send-judge-pack';
import { judgeUnhcrBawei } from './unhcr-population-bawei-verdict';
import {
  validateUnhcrTrueReadback, type UnhcrTrueReadback,
} from './unhcr-population-true-readback';
import {
  validateUnhcrLicenseCheck, type UnhcrLicenseCheck,
} from './unhcr-population-license-check';

export type UnhcrChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UnhcrChainStage {
  stage: string; state: UnhcrChainStageState; evidence: string; pending: string | null;
}
export interface UnhcrChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UnhcrPopulationBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface UnhcrPopulationTrueChain {
  source: 'unhcr-population'; kind: 'unhcr-population-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UnhcrChainStage[];
  sendJudgePack: UnhcrPopulationSendJudgePack;
  bawei: UnhcrChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UnhcrPopulationTrueChainInput {
  catalog: UnhcrPopulationCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUnhcrPopulationTrueChain(
  input: UnhcrPopulationTrueChainInput,
): UnhcrPopulationTrueChain {
  const card = validateUnhcrPopulationCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUnhcrPopulationSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UnhcrTrueReadback | null = input.readback === undefined
    ? null : validateUnhcrTrueReadback(card, input.readback);
  const lic: UnhcrLicenseCheck | null = input.license === undefined
    ? null : validateUnhcrLicenseCheck(sha, input.license);
  let bawei: UnhcrChainBawei;
  if (rb && lic) {
    const v = judgeUnhcrBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUnhcrPopulationBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('unhcr-population true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UnhcrChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口 total=[] 未给总数不垫数,样本前三来源国非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=null refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.coo}:${e.refugees}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可口径:checked CC BY 4.0,commercialAll=true 仅本源口径,attributionRequired=true 须署名 UNHCR 并注明改动,禁暗示背书/名称徽标不授权,第三方例外另行治理']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'unhcr-population', kind: 'unhcr-population-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

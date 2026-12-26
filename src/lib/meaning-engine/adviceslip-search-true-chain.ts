// 意义引擎第一百一十二门 AdviceSlip 建议检索真链总装核（CMD254·liudi-real-s6h7-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 API 页载 provided for free、© Tom Kiss
// 2013–2026,未给建议短句数据一揽子商用再分发声明,也未明示署名
// 要求,attributionRequired=false,商用停报掌舵人),不冒充已售卖/
// 已验收;totalResults=11 为 total_results、query=life 查询口径,
// 样本为返回清单前三条,非全部建议明细;样本只收 id/advice/date。
// 真读 done=逐 id 官方 /advice/{id} 真抓 match 3/3(该端点只回
// id/advice,date 以清单复抓为准),清单复抓 sha 与目录卡全等,不等于
// gw 送判已回。chainClosed 只在 delivered+八维pass+真读done 全齐
// 才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateAdviceSlipSearchCatalogCard, type AdviceSlipSearchCatalogCard,
} from './adviceslip-search-catalog-card';
import {
  buildAdviceSlipSearchSendJudgePack, judgeAdviceSlipSearchBaweiInitial,
  type AdviceSlipSearchSendJudgePack, type AdviceSlipSearchBaweiDim,
} from './adviceslip-search-send-judge-pack';
import { judgeAdviceSlipSearchBawei } from './adviceslip-search-bawei-verdict';
import {
  validateAdviceSlipSearchTrueReadback, type AdviceSlipSearchTrueReadback,
} from './adviceslip-search-true-readback';
import {
  validateAdviceSlipSearchLicenseCheck, type AdviceSlipSearchLicenseCheck,
} from './adviceslip-search-license-check';

export type AdviceSlipSearchChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface AdviceSlipSearchChainStage {
  stage: string; state: AdviceSlipSearchChainStageState; evidence: string; pending: string | null;
}
export interface AdviceSlipSearchChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: AdviceSlipSearchBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface AdviceSlipSearchTrueChain {
  source: 'adviceslip-search'; kind: 'adviceslip-search-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: AdviceSlipSearchChainStage[];
  sendJudgePack: AdviceSlipSearchSendJudgePack;
  bawei: AdviceSlipSearchChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface AdviceSlipSearchTrueChainInput {
  catalog: AdviceSlipSearchCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleAdviceSlipSearchTrueChain(
  input: AdviceSlipSearchTrueChainInput,
): AdviceSlipSearchTrueChain {
  const card = validateAdviceSlipSearchCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildAdviceSlipSearchSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: AdviceSlipSearchTrueReadback | null = input.readback === undefined
    ? null : validateAdviceSlipSearchTrueReadback(card, input.readback);
  const lic: AdviceSlipSearchLicenseCheck | null = input.license === undefined
    ? null : validateAdviceSlipSearchLicenseCheck(sha, input.license);
  let bawei: AdviceSlipSearchChainBawei;
  if (rb && lic) {
    const v = judgeAdviceSlipSearchBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeAdviceSlipSearchBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('adviceslip-search true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: AdviceSlipSearchChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(total_results query=life查询口径,样本返回清单前三条非全部建议明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 官方 /advice/{id} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官方 API 页载 provided for free、© Tom Kiss 2013–2026,未给建议短句数据一揽子商用再分发声明),attributionRequired=false(未明示署名要求),商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'adviceslip-search', kind: 'adviceslip-search-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

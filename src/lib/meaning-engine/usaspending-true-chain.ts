// 意义引擎第十八门 USAspending 联邦支出真链总装核（CMD254·liudi-real-s2ab-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 awardId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读(同查询复抓逐字节一致)+机构(Bureau of the Fiscal
// Service)补维后 7pass/1pending,许可维 pending——官方 API 文档页与
// Fiscal Service about 页真抓无明示数据许可/public-domain/商用再分发
// 条款,commercialAll=false 单列不假设,涉商用停报掌舵人;缺补维仍初判
// 5pass/3pending 不垫数。totalResults=null 响应不回总数(hasNext=true),
// 非全部联邦授予;金额为合同总授予值,时间窗为查询口径非合同起始。
// 真读 done=同官方 POST 查询复抓 byte-identical match 3/3,不等于 gw
// 送判已回。chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达且许可 pending 前恒 false,pending 清单逐项列明,不自销账。
import { validateUsaspendingCatalogCard, type UsaspendingCatalogCard } from './usaspending-catalog-card';
import {
  buildUsaspendingSendJudgePack, judgeUsaspendingBaweiInitial,
  type UsaspendingSendJudgePack, type UsaspendingBaweiDim,
} from './usaspending-send-judge-pack';
import { judgeUsaspendingBawei } from './usaspending-bawei-verdict';
import { validateUsaspendingTrueReadback, type UsaspendingTrueReadback } from './usaspending-true-readback';
import { validateUsaspendingLicenseCheck, type UsaspendingLicenseCheck } from './usaspending-license-check';

export type UsaspendingChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UsaspendingChainStage {
  stage: string; state: UsaspendingChainStageState; evidence: string; pending: string | null;
}
export interface UsaspendingChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UsaspendingBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface UsaspendingTrueChain {
  source: 'usaspending'; kind: 'usaspending-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UsaspendingChainStage[];
  sendJudgePack: UsaspendingSendJudgePack;
  bawei: UsaspendingChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UsaspendingTrueChainInput {
  catalog: UsaspendingCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUsaspendingTrueChain(input: UsaspendingTrueChainInput): UsaspendingTrueChain {
  const card = validateUsaspendingCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUsaspendingSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UsaspendingTrueReadback | null = input.readback === undefined
    ? null : validateUsaspendingTrueReadback(card, input.readback);
  const lic: UsaspendingLicenseCheck | null = input.license === undefined
    ? null : validateUsaspendingLicenseCheck(sha, input.license);
  let bawei: UsaspendingChainBawei;
  if (rb && lic) {
    const v = judgeUsaspendingBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: lic.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUsaspendingBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用/署名:初判占位,许可核后才定
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('usaspending true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.verdict === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length
    && rb.refetchSha256 === sha;
  const stages: UsaspendingChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(hasNext=true,非全部联邦授予) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `same-query refetch byte-identical sha=${rb.refetchSha256} bytes=${rb.refetchBytes} checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} awards=${rb.entries.map((e) => e.awardId).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待同官方查询复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-no-explicit-terms,commercialAll=false(官方页无明示数据许可/public-domain/商用再分发条款;attributionRequired=true),涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'usaspending', kind: 'usaspending-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

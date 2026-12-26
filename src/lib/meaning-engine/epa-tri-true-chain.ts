// 意义引擎第二十二门 EPA Envirofacts TRI 设施真链总装核（CMD254·liudi-real-s6ag-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 triFacilityId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (EPA checked-restricted:非商用/科学/教育可自由分发,商用可能受
// 美国及外国版权法保护;geospatial public domain 默认不扩到 TRI 设施
// 全集;涉商用停报掌舵人);totalResults=null 数组不回总数,样本仅
// STATE_ABBR=CA 首窗 ROWS 0:2 非全部 TRI 设施;街道地址/联系人
// 电话/邮箱不入卡不入包不入回读。
// 真读 done=逐 triFacilityId 官方 TRI_FACILITY_ID/{id}/JSON 真抓
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateEpaTriCatalogCard, type EpaTriCatalogCard } from './epa-tri-catalog-card';
import {
  buildEpaSendJudgePack, judgeEpaBaweiInitial,
  type EpaSendJudgePack, type EpaBaweiDim,
} from './epa-tri-send-judge-pack';
import { judgeEpaBawei } from './epa-tri-bawei-verdict';
import { validateEpaTrueReadback, type EpaTrueReadback } from './epa-tri-true-readback';
import { validateEpaLicenseCheck, type EpaLicenseCheck } from './epa-tri-license-check';

export type EpaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface EpaChainStage {
  stage: string; state: EpaChainStageState; evidence: string; pending: string | null;
}
export interface EpaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: EpaBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface EpaTrueChain {
  source: 'epa-tri'; kind: 'epa-tri-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: EpaChainStage[];
  sendJudgePack: EpaSendJudgePack;
  bawei: EpaChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface EpaTrueChainInput {
  catalog: EpaTriCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleEpaTrueChain(input: EpaTrueChainInput): EpaTrueChain {
  const card = validateEpaTriCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildEpaSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: EpaTrueReadback | null = input.readback === undefined
    ? null : validateEpaTrueReadback(card, input.readback);
  const lic: EpaLicenseCheck | null = input.license === undefined
    ? null : validateEpaLicenseCheck(sha, input.license);
  let bawei: EpaChainBawei;
  if (rb && lic) {
    const v = judgeEpaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeEpaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后仍 false(checked-restricted)
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('epa true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: EpaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(数组不回总数,CA首窗ROWS0:2非全部TRI设施) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-triFacilityId official refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ids=${rb.entries.map((e) => e.triFacilityId).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 triFacilityId 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(EPA 非商用/科学/教育可自由分发,商用可能受版权保护;geospatial public domain 不扩到 TRI 全集),涉商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'epa-tri', kind: 'epa-tri-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

// 意义引擎第二十六门 NHTSA vPIC 车辆品牌真链总装核（CMD254·liudi-real-s2af-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 makeId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读(同 endpoint 复抓逐字节一致)+机构(NHTSA vPIC)
// 补维后 7pass/1pending,许可维 pending——所查官方 vPIC 页无明示
// public-domain/商用再分发条款,commercialAll=false 单列不假设,
// attributionRequired=true,涉商用停报掌舵人;缺补维仍初判
// 5pass/3pending 不垫数。totalResults=195 为 Vehicle Type: car
// 乘用车品牌口径,非全部车辆品牌/车型。
// 真读 done=同官方 endpoint 复抓 byte-identical match 3/3,不等于 gw
// 送判已回。chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达且许可 pending 前恒 false,pending 清单逐项列明,不自销账。
import { validateNhtsaVpicCatalogCard, type NhtsaVpicCatalogCard } from './nhtsa-vpic-catalog-card';
import {
  buildNhtsaVpicSendJudgePack, judgeNhtsaVpicBaweiInitial,
  type NhtsaVpicSendJudgePack, type NhtsaVpicBaweiDim,
} from './nhtsa-vpic-send-judge-pack';
import { judgeNhtsaBawei } from './nhtsa-vpic-bawei-verdict';
import { validateNhtsaTrueReadback, type NhtsaTrueReadback } from './nhtsa-vpic-true-readback';
import { validateNhtsaLicenseCheck, type NhtsaLicenseCheck } from './nhtsa-vpic-license-check';

export type NhtsaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NhtsaChainStage {
  stage: string; state: NhtsaChainStageState; evidence: string; pending: string | null;
}
export interface NhtsaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NhtsaVpicBaweiDim[];
  commercialAll: false; attributionRequired: boolean; catalogSha256: string;
}
export interface NhtsaVpicTrueChain {
  source: 'nhtsa-vpic'; kind: 'nhtsa-vpic-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: NhtsaChainStage[];
  sendJudgePack: NhtsaVpicSendJudgePack;
  bawei: NhtsaChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NhtsaVpicTrueChainInput {
  catalog: NhtsaVpicCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNhtsaVpicTrueChain(input: NhtsaVpicTrueChainInput): NhtsaVpicTrueChain {
  const card = validateNhtsaVpicCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNhtsaVpicSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NhtsaTrueReadback | null = input.readback === undefined
    ? null : validateNhtsaTrueReadback(card, input.readback);
  const lic: NhtsaLicenseCheck | null = input.license === undefined
    ? null : validateNhtsaLicenseCheck(sha, input.license);
  let bawei: NhtsaChainBawei;
  if (rb && lic) {
    const v = judgeNhtsaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNhtsaVpicBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后仍 checked-pending,署名恒须
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nhtsa-vpic true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length
    && rb.refetchSha256 === sha;
  const stages: NhtsaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(Vehicle Type: car乘用车品牌口径,非全部车辆品牌/车型) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `same-endpoint refetch byte-identical sha=${rb.refetchSha256} bytes=${rb.refetchBytes} checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} makes=${rb.entries.map((e) => e.makeId).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待同官方 endpoint 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-pending,commercialAll=false(官方 vPIC 页无明示 public-domain/商用再分发条款;attributionRequired=true),涉商用停报掌舵人,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nhtsa-vpic', kind: 'nhtsa-vpic-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

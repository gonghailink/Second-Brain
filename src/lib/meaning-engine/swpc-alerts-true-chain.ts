// 意义引擎第七十四门 NOAA SWPC 空间天气警报真链总装核（CMD254·liudi-real-s1d0-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 productId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅
// 本源 SWPC/NWS 警报信息 public domain 范围(weather.gov disclaimer
// any lawful purpose,不得称己有/暗示 NOAA/NWS 背书/改后冒充官方),
// attributionRequired=false,不冒充已售卖/已验收;totalResults=66
// 为 alerts.json 数组长度当前警报清单口径,样本为前三条,非全部警报
// 明细;样本不收 message 正文。
// 真读 done=官方 alerts.json 复抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateSwpcCatalogCard,
  type SwpcCatalogCard,
} from './swpc-alerts-catalog-card';
import {
  buildSwpcSendJudgePack, judgeSwpcBaweiInitial,
  type SwpcSendJudgePack, type SwpcBaweiDim,
} from './swpc-alerts-send-judge-pack';
import { judgeSwpcBawei } from './swpc-alerts-bawei-verdict';
import {
  validateSwpcTrueReadback,
  type SwpcTrueReadback,
} from './swpc-alerts-true-readback';
import {
  validateSwpcLicenseCheck,
  type SwpcLicenseCheck,
} from './swpc-alerts-license-check';

export type SwpcChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface SwpcChainStage {
  stage: string; state: SwpcChainStageState; evidence: string; pending: string | null;
}
export interface SwpcChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: SwpcBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface SwpcTrueChain {
  source: 'swpc-alerts'; kind: 'swpc-alerts-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: SwpcChainStage[];
  sendJudgePack: SwpcSendJudgePack;
  bawei: SwpcChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface SwpcTrueChainInput {
  catalog: SwpcCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleSwpcTrueChain(input: SwpcTrueChainInput): SwpcTrueChain {
  const card = validateSwpcCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildSwpcSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: SwpcTrueReadback | null = input.readback === undefined
    ? null : validateSwpcTrueReadback(card, input.readback);
  const lic: SwpcLicenseCheck | null = input.license === undefined
    ? null : validateSwpcLicenseCheck(sha, input.license);
  let bawei: SwpcChainBawei;
  if (rb && lic) {
    const v = judgeSwpcBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeSwpcBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('swpc-alerts true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: SwpcChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(alerts.json 数组长度当前警报清单口径,样本前三条非全部警报明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `official-refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults}(未漂移) alerts=${rb.entries.map((e) => `${e.productId}:${e.issueDatetime}:${e.messageChars}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方 alerts.json 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:NWS 信息 public domain(weather.gov disclaimer any lawful purpose),commercialAll=true 仅本源 SWPC/NWS 警报信息范围,attributionRequired=false,不得称己有/暗示 NOAA/NWS 背书/改后冒充官方材料,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'swpc-alerts', kind: 'swpc-alerts-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

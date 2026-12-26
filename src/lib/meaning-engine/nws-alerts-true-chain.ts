// 意义引擎第十六门 NWS 天气警报真链总装核（CMD254·liudi-real-s1y-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 alert id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读 3/3+许可 checked(public domain)齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍 pending 不垫数;commercialAll=true 仅指 NWS 信息 public domain
// 可无偿用于任何合法目的(另有标注除外,署名非强制,不得称己有/暗示
// NOAA/NWS 背书/改后冒充官方材料),不冒充已售卖/已验收;
// totalResults=6 为 status=actual&severity=Extreme 查询在抓取时刻的
// features 命中数,非全量活跃警报总数。真读 done=per-alert 真抓对版,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done
// 全齐才 true,未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateNwsAlertsCatalogCard, type NwsAlertsCatalogCard } from './nws-alerts-catalog-card';
import {
  buildNwsSendJudgePack, judgeNwsBaweiInitial,
  type NwsSendJudgePack, type NwsBaweiDim,
} from './nws-alerts-send-judge-pack';
import { judgeNwsBawei } from './nws-alerts-bawei-verdict';
import { validateNwsTrueReadback, type NwsTrueReadback } from './nws-alerts-true-readback';
import { validateNwsLicenseCheck, type NwsLicenseCheck } from './nws-alerts-license-check';

export type NwsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NwsChainStage {
  stage: string; state: NwsChainStageState; evidence: string; pending: string | null;
}
export interface NwsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NwsBaweiDim[];
  commercialAll: boolean; catalogSha256: string;
}
export interface NwsTrueChain {
  source: 'nws-alerts'; kind: 'nws-alerts-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; alertIds: string[];
  stages: NwsChainStage[];
  sendJudgePack: NwsSendJudgePack;
  bawei: NwsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NwsTrueChainInput {
  catalog: NwsAlertsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNwsTrueChain(input: NwsTrueChainInput): NwsTrueChain {
  const card = validateNwsAlertsCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/alert id 序,造假直接抛,不进总装
  const pack = buildNwsSendJudgePack(card, { expectedSha256: sha });
  const alertIds = pack.catalog.alertIds;
  // 补维证据必须与目录卡同一把钥匙、同一批 alert id 同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/序/字段对账。
  const rb: NwsTrueReadback | null = input.readback === undefined
    ? null : validateNwsTrueReadback(card, input.readback);
  const lic: NwsLicenseCheck | null = input.license === undefined
    ? null : validateNwsLicenseCheck(sha, input.license);
  // 段3 八维判定:真读+许可齐才走更新判定;缺任一仍初判 pending,不垫数。
  let bawei: NwsChainBawei;
  if (rb && lic) {
    const v = judgeNwsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNwsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nws true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === alertIds.length && rb.matchCount === alertIds.length;
  const stages: NwsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(Extreme查询features命中口径非全量) sample=${pack.catalog.sampleCount} alerts=${alertIds.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-alert真抓 checked=${rb.checked} match=${rb.matchCount}/${alertIds.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待 per-alert 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:public domain checked,commercialAll=true 仅指 NWS 信息可无偿用于任何合法目的(另有标注除外,署名非强制,不得称己有/暗示 NOAA/NWS 背书),不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nws-alerts', kind: 'nws-alerts-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, alertIds, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

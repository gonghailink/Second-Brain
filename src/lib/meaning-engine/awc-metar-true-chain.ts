// 意义引擎第四十七门 NOAA 航空天气 METAR 真链总装核（CMD254·liudi-real-s6be-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 icaoId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅
// 本源 NWS/AWC 信息 public domain 范围(weather.gov disclaimer,
// 不得称己有/暗示 NOAA/NWS 背书/改后冒充官方),attributionRequired=false,
// 不冒充已售卖/已验收;totalResults=null 响应不回总数,非全部 METAR 站点;
// 观测为抓取时刻快照,非实时保证。
// 真读 done=逐站真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateAwcMetarCatalogCard,
  type AwcMetarCatalogCard,
} from './awc-metar-catalog-card';
import {
  buildAwcMetarSendJudgePack, judgeAwcMetarBaweiInitial,
  type AwcMetarSendJudgePack, type AwcMetarBaweiDim,
} from './awc-metar-send-judge-pack';
import { judgeAwcMetarBawei } from './awc-metar-bawei-verdict';
import {
  validateAwcMetarTrueReadback,
  type AwcMetarTrueReadback,
} from './awc-metar-true-readback';
import {
  validateAwcMetarLicenseCheck,
  type AwcMetarLicenseCheck,
} from './awc-metar-license-check';

export type AwcMetarChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface AwcMetarChainStage {
  stage: string; state: AwcMetarChainStageState; evidence: string; pending: string | null;
}
export interface AwcMetarChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: AwcMetarBaweiDim[];
  commercialAll: boolean; attributionRequired: false; catalogSha256: string;
}
export interface AwcMetarTrueChain {
  source: 'awc-metar'; kind: 'awc-metar-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: AwcMetarChainStage[];
  sendJudgePack: AwcMetarSendJudgePack;
  bawei: AwcMetarChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface AwcMetarTrueChainInput {
  catalog: AwcMetarCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleAwcMetarTrueChain(
  input: AwcMetarTrueChainInput,
): AwcMetarTrueChain {
  const card = validateAwcMetarCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildAwcMetarSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: AwcMetarTrueReadback | null = input.readback === undefined
    ? null : validateAwcMetarTrueReadback(card, input.readback);
  const lic: AwcMetarLicenseCheck | null = input.license === undefined
    ? null : validateAwcMetarLicenseCheck(sha, input.license);
  let bawei: AwcMetarChainBawei;
  if (rb && lic) {
    const v = judgeAwcMetarBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeAwcMetarBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('awc-metar true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: AwcMetarChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(响应不回总数非全部METAR站点) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-station checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} stations=${rb.entries.map((e) => `${e.icaoId}:${e.temp}C:${e.fltCat}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐站真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:NWS/AWC 信息 public domain,commercialAll=true 仅本源范围,attributionRequired=false,不得称己有/暗示 NOAA/NWS 背书/改后冒充官方材料']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'awc-metar', kind: 'awc-metar-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

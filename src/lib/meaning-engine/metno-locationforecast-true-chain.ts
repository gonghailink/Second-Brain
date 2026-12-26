// 意义引擎第四十五门 MET Norway Locationforecast 真链总装核（CMD254·liudi-real-s2az-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本时次序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅本源
// NLOD 2.0/CC BY 4.0 范围须署名 MET Norway,attributionRequired=true,
// 不冒充已售卖/已验收;totalResults=84 为 Oslo 单点 timeseries 清单口径,
// 非全部地点/全部气象数据;样本为预报快照非实测。
// 真读 done=同 endpoint 复抓字节级相同 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateMetnoLocationforecastCatalogCard,
  type MetnoLocationforecastCatalogCard,
} from './metno-locationforecast-catalog-card';
import {
  buildMetnoLocationforecastSendJudgePack, judgeMetnoLocationforecastBaweiInitial,
  type MetnoLocationforecastSendJudgePack, type MetnoLocationforecastBaweiDim,
} from './metno-locationforecast-send-judge-pack';
import { judgeMetnoLocationforecastBawei } from './metno-locationforecast-bawei-verdict';
import {
  validateMetnoLocationforecastTrueReadback,
  type MetnoLocationforecastTrueReadback,
} from './metno-locationforecast-true-readback';
import {
  validateMetnoLocationforecastLicenseCheck,
  type MetnoLocationforecastLicenseCheck,
} from './metno-locationforecast-license-check';

export type MetnoLocationforecastChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MetnoLocationforecastChainStage {
  stage: string; state: MetnoLocationforecastChainStageState; evidence: string; pending: string | null;
}
export interface MetnoLocationforecastChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MetnoLocationforecastBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface MetnoLocationforecastTrueChain {
  source: 'metno-locationforecast'; kind: 'metno-locationforecast-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: MetnoLocationforecastChainStage[];
  sendJudgePack: MetnoLocationforecastSendJudgePack;
  bawei: MetnoLocationforecastChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MetnoLocationforecastTrueChainInput {
  catalog: MetnoLocationforecastCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMetnoLocationforecastTrueChain(
  input: MetnoLocationforecastTrueChainInput,
): MetnoLocationforecastTrueChain {
  const card = validateMetnoLocationforecastCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMetnoLocationforecastSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MetnoLocationforecastTrueReadback | null = input.readback === undefined
    ? null : validateMetnoLocationforecastTrueReadback(card, input.readback);
  const lic: MetnoLocationforecastLicenseCheck | null = input.license === undefined
    ? null : validateMetnoLocationforecastLicenseCheck(sha, input.license);
  let bawei: MetnoLocationforecastChainBawei;
  if (rb && lic) {
    const v = judgeMetnoLocationforecastBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMetnoLocationforecastBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务不假设免除
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('metno-locationforecast true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MetnoLocationforecastChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(Oslo单点timeseries清单口径非全部地点) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `same-endpoint refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} updatedAt=${rb.updatedAt} entries=${rb.entries.map((e) => `${e.time}:${e.airTemperature}C:${e.symbolCode}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待同 endpoint 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:NLOD 2.0/CC BY 4.0,commercialAll=true 仅本源范围须署名 MET Norway,attributionRequired=true,Terms 要求识别性 User-Agent 且禁用 Yr/NRK/MET 命名/logo 冒充官方']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'metno-locationforecast', kind: 'metno-locationforecast-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

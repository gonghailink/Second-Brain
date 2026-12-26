// 意义引擎第二十四门 GB Carbon Intensity 真链总装核（CMD254·liudi-real-s3ah-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与区间 from 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 单列
// (CC BY 4.0 仅指本源许可,须署名 attributionRequired=true,不得
// 误导性替代/暗示背书,logo/word mark 须事先书面批准;不冒充已售卖/
// 已验收);totalResults=null 响应不回总数不冒充,样本为查询窗前 3 个
// 半小时区间,非全部 GB 碳强度历史。
// 真读 done=同 endpoint 复抓逐字节一致 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateCarbonIntensityCatalogCard, type CarbonIntensityCatalogCard } from './carbon-intensity-catalog-card';
import {
  buildCarbonIntensitySendJudgePack, judgeCarbonIntensityBaweiInitial,
  type CarbonIntensitySendJudgePack, type CarbonIntensityBaweiDim,
} from './carbon-intensity-send-judge-pack';
import { judgeCarbonBawei } from './carbon-intensity-bawei-verdict';
import { validateCarbonTrueReadback, type CarbonTrueReadback } from './carbon-intensity-true-readback';
import { validateCarbonLicenseCheck, type CarbonLicenseCheck } from './carbon-intensity-license-check';

export type CarbonChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CarbonChainStage {
  stage: string; state: CarbonChainStageState; evidence: string; pending: string | null;
}
export interface CarbonChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CarbonIntensityBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface CarbonIntensityTrueChain {
  source: 'carbon-intensity-gb'; kind: 'carbon-intensity-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CarbonChainStage[];
  sendJudgePack: CarbonIntensitySendJudgePack;
  bawei: CarbonChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CarbonIntensityTrueChainInput {
  catalog: CarbonIntensityCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCarbonIntensityTrueChain(input: CarbonIntensityTrueChainInput): CarbonIntensityTrueChain {
  const card = validateCarbonIntensityCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCarbonIntensitySendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CarbonTrueReadback | null = input.readback === undefined
    ? null : validateCarbonTrueReadback(card, input.readback);
  const lic: CarbonLicenseCheck | null = input.license === undefined
    ? null : validateCarbonLicenseCheck(sha, input.license);
  let bawei: CarbonChainBawei;
  if (rb && lic) {
    const v = judgeCarbonBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCarbonIntensityBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false,许可核后 true(CC BY 4.0),署名恒须
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('carbon-intensity true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CarbonChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(响应不回总数不冒充) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `same-endpoint refetch byte-identical checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} intervals=${rb.entries.map((e) => e.from).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待同 endpoint 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:CC BY 4.0,commercialAll=true 仅指本源许可,须署名,不得误导性替代/暗示背书,logo/word mark 须事先书面批准,不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'carbon-intensity-gb', kind: 'carbon-intensity-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

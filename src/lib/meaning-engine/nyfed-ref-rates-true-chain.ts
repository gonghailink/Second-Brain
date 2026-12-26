// 意义引擎第一百二十八门 NY Fed 参考利率真链总装核（CMD254·liudi-real-s2j7-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与利率序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,NY Fed Terms of Use 非独占许可附版权声明/
// 来源标识/规定署名/改动标注条件,特定 Content 另有 Use
// Restrictions,非无条件),attributionRequired=true,商用停报掌舵人,
// 不冒充已售卖/已验收;totalResults=6 为 refRates 数组长度 latest
// 口径,样本前三条非全部历史明细;SOFRAI percentRate/volume 诚实
// null 不垫数;样本只收 type/effectiveDate/percentRate/
// volumeInBillions,percentile/target/average/index/revision
// 明细不收。真读 done=复抓 sha 与目录卡全等+逐条 match 3/3,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+
// 真读done 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateNyfedRefRatesCatalogCard, type NyfedRefRatesCatalogCard,
} from './nyfed-ref-rates-catalog-card';
import {
  buildNyfedRefRatesSendJudgePack, judgeNyfedRefRatesBaweiInitial,
  type NyfedRefRatesSendJudgePack, type NyfedRefRatesBaweiDim,
} from './nyfed-ref-rates-send-judge-pack';
import { judgeNyfedRefRatesBawei } from './nyfed-ref-rates-bawei-verdict';
import {
  validateNyfedRefRatesTrueReadback, type NyfedRefRatesTrueReadback,
} from './nyfed-ref-rates-true-readback';
import {
  validateNyfedRefRatesLicenseCheck, type NyfedRefRatesLicenseCheck,
} from './nyfed-ref-rates-license-check';

export type NyfedRefRatesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NyfedRefRatesChainStage {
  stage: string; state: NyfedRefRatesChainStageState; evidence: string; pending: string | null;
}
export interface NyfedRefRatesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NyfedRefRatesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NyfedRefRatesTrueChain {
  source: 'nyfed-ref-rates'; kind: 'nyfed-ref-rates-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NyfedRefRatesChainStage[];
  sendJudgePack: NyfedRefRatesSendJudgePack;
  bawei: NyfedRefRatesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NyfedRefRatesTrueChainInput {
  catalog: NyfedRefRatesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNyfedRefRatesTrueChain(
  input: NyfedRefRatesTrueChainInput,
): NyfedRefRatesTrueChain {
  const card = validateNyfedRefRatesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNyfedRefRatesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NyfedRefRatesTrueReadback | null = input.readback === undefined
    ? null : validateNyfedRefRatesTrueReadback(card, input.readback);
  const lic: NyfedRefRatesLicenseCheck | null = input.license === undefined
    ? null : validateNyfedRefRatesLicenseCheck(sha, input.license);
  let bawei: NyfedRefRatesChainBawei;
  if (rb && lic) {
    const v = judgeNyfedRefRatesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNyfedRefRatesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nyfed-ref-rates true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NyfedRefRatesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(refRates数组长度 latest口径,样本前三条非全部历史明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.type).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(NY Fed Terms of Use 非独占许可附版权声明/来源标识/规定署名/改动标注条件,非无条件),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nyfed-ref-rates', kind: 'nyfed-ref-rates-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

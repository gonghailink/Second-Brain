// 意义引擎第一百一十九门 Sunrise-Sunset 太阳事件时刻真链总装核（CMD254·liudi-real-s3h8-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 event:time 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官网明示 API free to use、无 sign up/API key、
// 合理量免费,但 attribution required 展示数据处须可见链接
// sunrise-sunset.org,无一揽子商用再分发声明),attributionRequired=true,
// 商用停报掌舵人,不冒充已售卖/已验收;totalResults=null(接口未给
// 总数不垫数,样本为 London 单点 2026-12-25 三事件,非全部地点/日期
// 明细);样本只收 event/time/dayLengthSeconds/status/tzid,twilight
// 明细不收。真读 done=清单复抓 sha 与目录卡全等+三事件 match 3/3,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done
// 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateSunriseSunsetCatalogCard, type SunriseSunsetCatalogCard,
} from './sunrisesunset-solar-catalog-card';
import {
  buildSunriseSunsetSendJudgePack, judgeSunriseSunsetBaweiInitial,
  type SunriseSunsetSendJudgePack, type SunriseSunsetBaweiDim,
} from './sunrisesunset-solar-send-judge-pack';
import { judgeSunriseSunsetBawei } from './sunrisesunset-solar-bawei-verdict';
import {
  validateSunriseSunsetTrueReadback, type SunriseSunsetTrueReadback,
} from './sunrisesunset-solar-true-readback';
import {
  validateSunriseSunsetLicenseCheck, type SunriseSunsetLicenseCheck,
} from './sunrisesunset-solar-license-check';

export type SunriseSunsetChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface SunriseSunsetChainStage {
  stage: string; state: SunriseSunsetChainStageState; evidence: string; pending: string | null;
}
export interface SunriseSunsetChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: SunriseSunsetBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface SunriseSunsetTrueChain {
  source: 'sunrisesunset-solar'; kind: 'sunrisesunset-solar-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: SunriseSunsetChainStage[];
  sendJudgePack: SunriseSunsetSendJudgePack;
  bawei: SunriseSunsetChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface SunriseSunsetTrueChainInput {
  catalog: SunriseSunsetCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleSunriseSunsetTrueChain(
  input: SunriseSunsetTrueChainInput,
): SunriseSunsetTrueChain {
  const card = validateSunriseSunsetCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildSunriseSunsetSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: SunriseSunsetTrueReadback | null = input.readback === undefined
    ? null : validateSunriseSunsetTrueReadback(card, input.readback);
  const lic: SunriseSunsetLicenseCheck | null = input.license === undefined
    ? null : validateSunriseSunsetLicenseCheck(sha, input.license);
  let bawei: SunriseSunsetChainBawei;
  if (rb && lic) {
    const v = judgeSunriseSunsetBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeSunriseSunsetBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('sunrisesunset-solar true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: SunriseSunsetChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数不垫数,London单点2026-12-25三事件非全部地点/日期明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.event}:${e.time}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官网 API free to use、无 sign up/API key、合理量免费,无一揽子商用再分发声明),attributionRequired=true(展示数据处须可见链接 sunrise-sunset.org),商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'sunrisesunset-solar', kind: 'sunrisesunset-solar-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

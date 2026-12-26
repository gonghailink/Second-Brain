// 意义引擎第二十门 NOAA CO-OPS 潮汐站真链总装核（CMD254·liudi-real-s1ac-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 stationId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 单列
// (NOAA CO-OPS 政府服务器信息 public domain,公众可自由使用,另有标注
// 除外;NOS 请求署名非强制 attributionRequired=false;不得改内容冒充
// 官方材料;仅指本源许可,不冒充已售卖/已验收);totalResults=302 为
// stations type=waterlevels 水位站类型口径,非全部 CO-OPS 站型。
// 真读 done=逐 stationId 官方 stations/{id}.json 真抓 match 3/3,
// affiliations NWLON/NWLON/PORTS,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateNoaaTidesCatalogCard, type NoaaTidesCatalogCard } from './noaa-tides-catalog-card';
import {
  buildNoaaSendJudgePack, judgeNoaaBaweiInitial,
  type NoaaSendJudgePack, type NoaaBaweiDim,
} from './noaa-tides-send-judge-pack';
import { judgeNoaaBawei } from './noaa-tides-bawei-verdict';
import { validateNoaaTrueReadback, type NoaaTrueReadback } from './noaa-tides-true-readback';
import { validateNoaaLicenseCheck, type NoaaLicenseCheck } from './noaa-tides-license-check';

export type NoaaChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NoaaChainStage {
  stage: string; state: NoaaChainStageState; evidence: string; pending: string | null;
}
export interface NoaaChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NoaaBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NoaaTrueChain {
  source: 'noaa-tides'; kind: 'noaa-tides-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NoaaChainStage[];
  sendJudgePack: NoaaSendJudgePack;
  bawei: NoaaChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NoaaTrueChainInput {
  catalog: NoaaTidesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNoaaTrueChain(input: NoaaTrueChainInput): NoaaTrueChain {
  const card = validateNoaaTidesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNoaaSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NoaaTrueReadback | null = input.readback === undefined
    ? null : validateNoaaTrueReadback(card, input.readback);
  const lic: NoaaLicenseCheck | null = input.license === undefined
    ? null : validateNoaaLicenseCheck(sha, input.license);
  let bawei: NoaaChainBawei;
  if (rb && lic) {
    const v = judgeNoaaBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNoaaBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:初判 commercialAll=false 占位,许可核后才 true
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('noaa true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NoaaChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(type=waterlevels水位站类型口径非全部站型) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-stationId official refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} ids=${rb.entries.map((e) => e.stationId).join(',')} affiliations=${rb.entries.map((e) => e.affiliations).join('/')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 stationId 官方真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅指本源(NOAA CO-OPS 政府服务器信息 public domain 公众可自由使用,另有标注除外;NOS 请求署名非强制;不得改内容冒充官方材料),不冒充已售卖/已验收']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'noaa-tides', kind: 'noaa-tides-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

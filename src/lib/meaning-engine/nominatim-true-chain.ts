// 意义引擎第三十五门 Nominatim 真链总装核（CMD254·liudi-real-s1as-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 osmType/osmId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false 单列
// (ODbL 1.0 credit+share-alike,Nominatim 政策最高 1 请求/秒/禁 heavy
// use/商用访问可撤回,attributionRequired=true,涉商用停报掌舵人);
// totalResults=null 为 limit=3 截断口径,非全部 OSM 地点/全部 Paris 匹配。
// 真读 done=逐 osmId lookup 真抓稳定字段 match 3/3,place_id 2/3 漂移
// 如实登记,不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+
// 真读done 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import { validateNominatimCatalogCard, type NominatimCatalogCard } from './nominatim-catalog-card';
import {
  buildNominatimSendJudgePack, judgeNominatimBaweiInitial,
  type NominatimSendJudgePack, type NominatimBaweiDim,
} from './nominatim-send-judge-pack';
import { judgeNominatimBawei } from './nominatim-bawei-verdict';
import { validateNominatimTrueReadback, type NominatimTrueReadback } from './nominatim-true-readback';
import { validateNominatimLicenseCheck, type NominatimLicenseCheck } from './nominatim-license-check';

export type NominatimChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NominatimChainStage {
  stage: string; state: NominatimChainStageState; evidence: string; pending: string | null;
}
export interface NominatimChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NominatimBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface NominatimTrueChain {
  source: 'nominatim'; kind: 'nominatim-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NominatimChainStage[];
  sendJudgePack: NominatimSendJudgePack;
  bawei: NominatimChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NominatimTrueChainInput {
  catalog: NominatimCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNominatimTrueChain(input: NominatimTrueChainInput): NominatimTrueChain {
  const card = validateNominatimCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNominatimSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NominatimTrueReadback | null = input.readback === undefined
    ? null : validateNominatimTrueReadback(card, input.readback);
  const lic: NominatimLicenseCheck | null = input.license === undefined
    ? null : validateNominatimLicenseCheck(sha, input.license);
  let bawei: NominatimChainBawei;
  if (rb && lic) {
    const v = judgeNominatimBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNominatimBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务按 ODbL 恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nominatim true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const drift = rb ? rb.entries.filter((e) => e.placeIdDrift).length : 0;
  const stages: NominatimChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(limit=3截断非全部OSM地点/全部Paris匹配) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-osmId lookup checked=${rb.checked} stable-field match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} places=${rb.entries.map((e) => `${e.osmType}/${e.osmId}`).join(',')} placeIdDrift=${drift}/3 recorded` : '无真读证据',
      pending: readbackDone ? null : '待逐 osmId 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:ODbL 1.0 credit+share-alike,Nominatim 最高 1 请求/秒/禁 heavy use/商用访问可撤回,commercialAll=false,涉商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nominatim', kind: 'nominatim-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

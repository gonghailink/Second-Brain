// 意义引擎第一百一十六门 Open-Meteo 地理编码真链总装核（CMD254·liudi-real-s2h9-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Terms 明示免费 API 仅供非商用、CC-BY 4.0
// 须署名,商用须 customer API key),attributionRequired=true,商用停报
// 掌舵人,不冒充已售卖/已验收;totalResults=null(接口未给总数,
// name=Berlin&count=3 查询口径,样本返回三条非全部匹配明细);样本只收
// id/name/country/featureCode/timezone/population,精确坐标不收。真读
// done=逐条官方 /v1/get 真抓 match 3/3(清单复抓 sha 因
// generationtime_ms 轮换不同,如实记录),不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateOpenMeteoGeocodingCatalogCard, type OpenMeteoGeocodingCatalogCard,
} from './openmeteo-geocoding-catalog-card';
import {
  buildOpenMeteoGeocodingSendJudgePack, judgeOpenMeteoGeocodingBaweiInitial,
  type OpenMeteoGeocodingSendJudgePack, type OpenMeteoGeocodingBaweiDim,
} from './openmeteo-geocoding-send-judge-pack';
import { judgeOpenMeteoGeocodingBawei } from './openmeteo-geocoding-bawei-verdict';
import {
  validateOpenMeteoGeocodingTrueReadback, type OpenMeteoGeocodingTrueReadback,
} from './openmeteo-geocoding-true-readback';
import {
  validateOpenMeteoGeocodingLicenseCheck, type OpenMeteoGeocodingLicenseCheck,
} from './openmeteo-geocoding-license-check';

export type OpenMeteoGeocodingChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenMeteoGeocodingChainStage {
  stage: string; state: OpenMeteoGeocodingChainStageState; evidence: string; pending: string | null;
}
export interface OpenMeteoGeocodingChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenMeteoGeocodingBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OpenMeteoGeocodingTrueChain {
  source: 'openmeteo-geocoding'; kind: 'openmeteo-geocoding-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: OpenMeteoGeocodingChainStage[];
  sendJudgePack: OpenMeteoGeocodingSendJudgePack;
  bawei: OpenMeteoGeocodingChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenMeteoGeocodingTrueChainInput {
  catalog: OpenMeteoGeocodingCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenMeteoGeocodingTrueChain(
  input: OpenMeteoGeocodingTrueChainInput,
): OpenMeteoGeocodingTrueChain {
  const card = validateOpenMeteoGeocodingCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpenMeteoGeocodingSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpenMeteoGeocodingTrueReadback | null = input.readback === undefined
    ? null : validateOpenMeteoGeocodingTrueReadback(card, input.readback);
  const lic: OpenMeteoGeocodingLicenseCheck | null = input.license === undefined
    ? null : validateOpenMeteoGeocodingLicenseCheck(sha, input.license);
  let bawei: OpenMeteoGeocodingChainBawei;
  if (rb && lic) {
    const v = judgeOpenMeteoGeocodingBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenMeteoGeocodingBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('openmeteo-geocoding true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpenMeteoGeocodingChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数,name=Berlin&count=3查询口径,样本返回三条非全部匹配明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-id checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐条官方 /v1/get 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(免费 API 仅供非商用,商用须 customer API key),attributionRequired=true(CC-BY 4.0 须署名,地点数据基于 GeoNames),商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'openmeteo-geocoding', kind: 'openmeteo-geocoding-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

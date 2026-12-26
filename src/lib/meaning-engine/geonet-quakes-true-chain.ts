// 意义引擎第一百八十门 GeoNet 新西兰地震真链总装核
// (CMD254·liudi-real-s1m40-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(2026p966368 / 2026p957734 / 2026p946277)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true
// 仅源口径(checked,官方 about 页与 API 文档页脚明示 GeoNet content
// is copyright Earth Sciences New Zealand and is licensed under a
// Creative Commons Attribution 3.0 New Zealand License (CC BY 3.0 NZ);
// ≠已售/已验收),attributionRequired=true(CC BY 须署名);
// 接口未给总数字段 totalResults=null 不垫数,实查 features 100 条
// (MMI=4 检索口径、非 GeoNet 全集),样本前三非全部明细;
// 样本只收 publicID/time/magnitude/mmi/locality,不收
// geometry/depth/quality 明细。
// 真读 done=复抓 28320B sha 全等无漂移+publicID/time/locality match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateGeonetQuakesCatalogCard, type GeonetQuakesCatalogCard,
} from './geonet-quakes-catalog-card';
import {
  buildGeonetQuakesSendJudgePack, judgeGeonetQuakesBaweiInitial,
  type GeonetQuakesSendJudgePack, type GeonetQuakesBaweiDim,
} from './geonet-quakes-send-judge-pack';
import { judgeGeonetQuakesBawei } from './geonet-quakes-bawei-verdict';
import {
  validateGeonetQuakesTrueReadback, type GeonetQuakesTrueReadback,
} from './geonet-quakes-true-readback';
import {
  validateGeonetQuakesLicenseCheck, type GeonetQuakesLicenseCheck,
} from './geonet-quakes-license-check';

export type GeonetQuakesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface GeonetQuakesChainStage {
  stage: string; state: GeonetQuakesChainStageState; evidence: string; pending: string | null;
}
export interface GeonetQuakesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: GeonetQuakesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface GeonetQuakesTrueChain {
  source: 'geonet-quakes'; kind: 'geonet-quakes-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: GeonetQuakesChainStage[];
  sendJudgePack: GeonetQuakesSendJudgePack;
  bawei: GeonetQuakesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface GeonetQuakesTrueChainInput {
  catalog: GeonetQuakesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleGeonetQuakesTrueChain(
  input: GeonetQuakesTrueChainInput,
): GeonetQuakesTrueChain {
  const card = validateGeonetQuakesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildGeonetQuakesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: GeonetQuakesTrueReadback | null = input.readback === undefined
    ? null : validateGeonetQuakesTrueReadback(card, input.readback);
  const lic: GeonetQuakesLicenseCheck | null = input.license === undefined
    ? null : validateGeonetQuakesLicenseCheck(sha, input.license);
  let bawei: GeonetQuakesChainBawei;
  if (rb && lic) {
    const v = judgeGeonetQuakesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeGeonetQuakesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('geonet-quakes true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: GeonetQuakesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数,实查 features 100 条 MMI=4 检索口径、非 GeoNet 全集,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchObservedFeatures=${rb.refetchObservedFeatures} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.publicID).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked,commercialAll=true 仅源口径(CC BY 3.0 NZ,≠已售/已验收),attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'geonet-quakes', kind: 'geonet-quakes-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

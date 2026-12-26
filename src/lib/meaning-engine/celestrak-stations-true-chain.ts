// 意义引擎第一百三十门 CelesTrak 空间站轨道根数真链总装核（CMD254·liudi-real-s3j2-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 noradCatId:objectName 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,CelesTrak 501(c)(3) 非营利,GP 数据源于美国
// 政府 general perturbations 轨道数据,官网称 freely available to
// all users,未见无条件商用再分发许可声明,not unconditional),
// attributionRequired=false(未见强制署名条款,不垫数),商用停报
// 掌舵人,不冒充已售卖/已验收;totalResults=17(stations 组返回
// 数组长度口径,样本前三条,非全部在轨物体明细);样本只收
// objectName/objectId/noradCatId/epoch/meanMotion/eccentricity/
// inclination,不收 RA_OF_ASC_NODE/ARG_OF_PERICENTER/
// MEAN_ANOMALY/BSTAR 完整根数明细。真读 done=官方端点复抓 sha
// 与目录卡全等+逐条 match 3/3,不等于 gw 送判已回。chainClosed
// 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒
// false,不垫数、不自销账。
import {
  validateCelestrakStationsCatalogCard, type CelestrakStationsCatalogCard,
} from './celestrak-stations-catalog-card';
import {
  buildCelestrakStationsSendJudgePack, judgeCelestrakStationsBaweiInitial,
  type CelestrakStationsSendJudgePack, type CelestrakStationsBaweiDim,
} from './celestrak-stations-send-judge-pack';
import { judgeCelestrakStationsBawei } from './celestrak-stations-bawei-verdict';
import {
  validateCelestrakStationsTrueReadback, type CelestrakStationsTrueReadback,
} from './celestrak-stations-true-readback';
import {
  validateCelestrakStationsLicenseCheck, type CelestrakStationsLicenseCheck,
} from './celestrak-stations-license-check';

export type CelestrakStationsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CelestrakStationsChainStage {
  stage: string; state: CelestrakStationsChainStageState; evidence: string; pending: string | null;
}
export interface CelestrakStationsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CelestrakStationsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface CelestrakStationsTrueChain {
  source: 'celestrak-stations'; kind: 'celestrak-stations-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CelestrakStationsChainStage[];
  sendJudgePack: CelestrakStationsSendJudgePack;
  bawei: CelestrakStationsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CelestrakStationsTrueChainInput {
  catalog: CelestrakStationsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCelestrakStationsTrueChain(
  input: CelestrakStationsTrueChainInput,
): CelestrakStationsTrueChain {
  const card = validateCelestrakStationsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCelestrakStationsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CelestrakStationsTrueReadback | null = input.readback === undefined
    ? null : validateCelestrakStationsTrueReadback(card, input.readback);
  const lic: CelestrakStationsLicenseCheck | null = input.license === undefined
    ? null : validateCelestrakStationsLicenseCheck(sha, input.license);
  let bawei: CelestrakStationsChainBawei;
  if (rb && lic) {
    const v = judgeCelestrakStationsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCelestrakStationsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('celestrak-stations true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CelestrakStationsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(stations组返回数组长度口径,样本前三条非全部在轨物体明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.noradCatId}:${e.objectName}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(CelesTrak 501(c)(3)非营利,GP数据 freely available to all users,未见无条件商用再分发许可声明 not unconditional),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'celestrak-stations', kind: 'celestrak-stations-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

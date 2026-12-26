// 意义引擎第一百八十四门 OSRM 驾车路由真链总装核
// (CMD254·liudi-real-s2m47-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(Friedrichstraße / Torstraße / Platz der Vereinten Nationen)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (软件 LICENSE.TXT 为 BSD 式再分发保留版权声明,底层 OpenStreetMap
// 数据 ODbL 署名+相同方式共享,演示路由服务输出无 blanket 商用
// 再分发许可,不假设),commercialAll=false、attributionRequired=true,
// 商用停报掌舵人;totalResults=null 接口未给总数字段不垫数,样本为
// 柏林三点路由 waypoints 三条、非全球路网全集;样本只收 name/lng/lat,
// 不收 hint/geometry/legs 明细。
// 真读 done=复抓 898B sha 全等无漂移+name/lng/lat match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateOsrmRouteDrivingCatalogCard, type OsrmRouteDrivingCatalogCard,
} from './osrm-route-driving-catalog-card';
import {
  buildOsrmRouteDrivingSendJudgePack, judgeOsrmRouteDrivingBaweiInitial,
  type OsrmRouteDrivingSendJudgePack, type OsrmRouteDrivingBaweiDim,
} from './osrm-route-driving-send-judge-pack';
import { judgeOsrmRouteDrivingBawei } from './osrm-route-driving-bawei-verdict';
import {
  validateOsrmRouteDrivingTrueReadback, type OsrmRouteDrivingTrueReadback,
} from './osrm-route-driving-true-readback';
import {
  validateOsrmRouteDrivingLicenseCheck, type OsrmRouteDrivingLicenseCheck,
} from './osrm-route-driving-license-check';

export type OsrmRouteDrivingChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OsrmRouteDrivingChainStage {
  stage: string; state: OsrmRouteDrivingChainStageState; evidence: string; pending: string | null;
}
export interface OsrmRouteDrivingChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OsrmRouteDrivingBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OsrmRouteDrivingTrueChain {
  source: 'osrm-route-driving'; kind: 'osrm-route-driving-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OsrmRouteDrivingChainStage[];
  sendJudgePack: OsrmRouteDrivingSendJudgePack;
  bawei: OsrmRouteDrivingChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OsrmRouteDrivingTrueChainInput {
  catalog: OsrmRouteDrivingCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOsrmRouteDrivingTrueChain(
  input: OsrmRouteDrivingTrueChainInput,
): OsrmRouteDrivingTrueChain {
  const card = validateOsrmRouteDrivingCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOsrmRouteDrivingSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OsrmRouteDrivingTrueReadback | null = input.readback === undefined
    ? null : validateOsrmRouteDrivingTrueReadback(card, input.readback);
  const lic: OsrmRouteDrivingLicenseCheck | null = input.license === undefined
    ? null : validateOsrmRouteDrivingLicenseCheck(sha, input.license);
  let bawei: OsrmRouteDrivingChainBawei;
  if (rb && lic) {
    const v = judgeOsrmRouteDrivingBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOsrmRouteDrivingBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('osrm-route-driving true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OsrmRouteDrivingChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(接口未给总数字段不垫数,样本为柏林三点路由 waypoints 三条、非全球路网全集) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.name).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,软件 BSD 式、底层 OSM 数据 ODbL 署名+相同方式共享、演示服务无 blanket 商用,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'osrm-route-driving', kind: 'osrm-route-driving-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

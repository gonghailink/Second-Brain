// 意义引擎第一百七十四门 USGS 水文站流量真链总装核
// (CMD254·liudi-real-s2m35-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(01645000 SENECA CREEK 517 /
// 01646500 POTOMAC RIVER 14600 / 01648000 ROCK CREEK 81.7)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Water Services 页明示 USGS 经 REST API
// 提供水文数据、最新数据 provisional subject to revision;USGS
// copyrights-and-credits 页 HTTP403 未绕,可达官方页未读得 blanket
// 商用再分发许可,故不假设 blanket 商用),attributionRequired=true,
// 商用停报掌舵人,不冒充已售卖/已验收;接口未给总数
// totalResults=null 不垫数,非 NWIS 全集,本次实查 3 条 timeSeries,
// 样本前三非全部明细;样本只收 siteName/siteCode/variableCode/
// latestValue/latestDateTime,不收 geoLocation/qualifiers/method/queryInfo。
// 真读 done=复抓同字节 5455B(sha 差仅 queryInfo requestDT/requestId
// 元数据)+siteName/siteCode/variableCode/latestValue/latestDateTime
// match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateUsgsWaterStreamflowCatalogCard, type UsgsWaterStreamflowCatalogCard,
} from './usgs-water-streamflow-catalog-card';
import {
  buildUsgsWaterStreamflowSendJudgePack, judgeUsgsWaterStreamflowBaweiInitial,
  type UsgsWaterStreamflowSendJudgePack, type UsgsWaterStreamflowBaweiDim,
} from './usgs-water-streamflow-send-judge-pack';
import { judgeUsgsWaterStreamflowBawei } from './usgs-water-streamflow-bawei-verdict';
import {
  validateUsgsWaterStreamflowTrueReadback, type UsgsWaterStreamflowTrueReadback,
} from './usgs-water-streamflow-true-readback';
import {
  validateUsgsWaterStreamflowLicenseCheck, type UsgsWaterStreamflowLicenseCheck,
} from './usgs-water-streamflow-license-check';

export type UsgsWaterStreamflowChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UsgsWaterStreamflowChainStage {
  stage: string; state: UsgsWaterStreamflowChainStageState; evidence: string; pending: string | null;
}
export interface UsgsWaterStreamflowChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UsgsWaterStreamflowBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface UsgsWaterStreamflowTrueChain {
  source: 'usgs-water-streamflow'; kind: 'usgs-water-streamflow-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UsgsWaterStreamflowChainStage[];
  sendJudgePack: UsgsWaterStreamflowSendJudgePack;
  bawei: UsgsWaterStreamflowChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UsgsWaterStreamflowTrueChainInput {
  catalog: UsgsWaterStreamflowCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUsgsWaterStreamflowTrueChain(
  input: UsgsWaterStreamflowTrueChainInput,
): UsgsWaterStreamflowTrueChain {
  const card = validateUsgsWaterStreamflowCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUsgsWaterStreamflowSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UsgsWaterStreamflowTrueReadback | null = input.readback === undefined
    ? null : validateUsgsWaterStreamflowTrueReadback(card, input.readback);
  const lic: UsgsWaterStreamflowLicenseCheck | null = input.license === undefined
    ? null : validateUsgsWaterStreamflowLicenseCheck(sha, input.license);
  let bawei: UsgsWaterStreamflowChainBawei;
  if (rb && lic) {
    const v = judgeUsgsWaterStreamflowBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUsgsWaterStreamflowBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('usgs-water-streamflow true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UsgsWaterStreamflowChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,非NWIS全集,本次实查3条timeSeries,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.siteCode).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官方页未读得 blanket 商用再分发许可,copyrights 页 403 未绕,不假设 blanket 商用),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'usgs-water-streamflow', kind: 'usgs-water-streamflow-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

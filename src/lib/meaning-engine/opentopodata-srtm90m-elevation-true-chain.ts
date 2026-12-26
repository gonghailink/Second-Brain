// 意义引擎第一百八十三门 OpenTopoData 高程真链总装核
// (CMD254·liudi-real-s1m44-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(35.68|139.69 / 27.99|86.93 / 46.85|7.98)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;许可 checked-restricted
// (官方站提供免费公共 API 有限额与付费托管,但未明示高程数据
// blanket 许可或商用再分发;SRTM 90m 由 USGS 托管,USGS 页
// HTTP403 未绕、GitHub LICENSE HTTP404,不假设 blanket 商用再分发),
// commercialAll=false、attributionRequired=true,商用停报掌舵人;
// totalResults=3 明标本次 locations 三点检索口径、非全球高程全集,
// 样本三条即本次返回全部;样本只收 dataset/elevation/lat/lng,
// 不收 location 等明细。
// 真读 done=复抓 455B sha 全等无漂移+dataset/elevation/lat/lng match 3/3,
// 不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateOpentopodataSrtm90mElevationCatalogCard, type OpentopodataSrtm90mElevationCatalogCard,
} from './opentopodata-srtm90m-elevation-catalog-card';
import {
  buildOpentopodataSrtm90mElevationSendJudgePack, judgeOpentopodataSrtm90mElevationBaweiInitial,
  type OpentopodataSrtm90mElevationSendJudgePack, type OpentopodataSrtm90mElevationBaweiDim,
} from './opentopodata-srtm90m-elevation-send-judge-pack';
import { judgeOpentopodataSrtm90mElevationBawei } from './opentopodata-srtm90m-elevation-bawei-verdict';
import {
  validateOpentopodataSrtm90mElevationTrueReadback, type OpentopodataSrtm90mElevationTrueReadback,
} from './opentopodata-srtm90m-elevation-true-readback';
import {
  validateOpentopodataSrtm90mElevationLicenseCheck, type OpentopodataSrtm90mElevationLicenseCheck,
} from './opentopodata-srtm90m-elevation-license-check';

export type OpentopodataSrtm90mElevationChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpentopodataSrtm90mElevationChainStage {
  stage: string; state: OpentopodataSrtm90mElevationChainStageState; evidence: string; pending: string | null;
}
export interface OpentopodataSrtm90mElevationChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpentopodataSrtm90mElevationBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OpentopodataSrtm90mElevationTrueChain {
  source: 'opentopodata-srtm90m-elevation'; kind: 'opentopodata-srtm90m-elevation-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: OpentopodataSrtm90mElevationChainStage[];
  sendJudgePack: OpentopodataSrtm90mElevationSendJudgePack;
  bawei: OpentopodataSrtm90mElevationChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpentopodataSrtm90mElevationTrueChainInput {
  catalog: OpentopodataSrtm90mElevationCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpentopodataSrtm90mElevationTrueChain(
  input: OpentopodataSrtm90mElevationTrueChainInput,
): OpentopodataSrtm90mElevationTrueChain {
  const card = validateOpentopodataSrtm90mElevationCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpentopodataSrtm90mElevationSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpentopodataSrtm90mElevationTrueReadback | null = input.readback === undefined
    ? null : validateOpentopodataSrtm90mElevationTrueReadback(card, input.readback);
  const lic: OpentopodataSrtm90mElevationLicenseCheck | null = input.license === undefined
    ? null : validateOpentopodataSrtm90mElevationLicenseCheck(sha, input.license);
  let bawei: OpentopodataSrtm90mElevationChainBawei;
  if (rb && lic) {
    const v = judgeOpentopodataSrtm90mElevationBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpentopodataSrtm90mElevationBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('opentopodata-srtm90m-elevation true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpentopodataSrtm90mElevationChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(本次 locations 三点检索口径、非全球高程全集,样本三条即本次返回全部) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(' | ')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => `${e.lat}|${e.lng}`).join(' | ')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,免费公共 API 有限额、官网无 blanket 许可、USGS 页 HTTP403 未绕,commercialAll=false attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'opentopodata-srtm90m-elevation', kind: 'opentopodata-srtm90m-elevation-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

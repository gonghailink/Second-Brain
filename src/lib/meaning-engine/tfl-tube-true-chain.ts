// 意义引擎第三十八门 TfL 伦敦地铁真链总装核（CMD254·liudi-real-s2ar-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与线路 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=true 仅本源
// TfL OGL v2.0 修订范围,须署名 "Powered by TfL Open Data" 及 OS/Geomni
// 声明、守品牌规范与流量上限、不得暗示背书,不冒充已售卖/已验收;
// totalResults=11 为 tube 模式线路清单口径,非全部 TfL 交通模式/线路。
// 真读 done=逐线 Line/{id}/Status 真抓 match 3/3(状态为抓取时刻快照),
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done
// 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import { validateTflTubeCatalogCard, type TflTubeCatalogCard } from './tfl-tube-catalog-card';
import {
  buildTflTubeSendJudgePack, judgeTflTubeBaweiInitial,
  type TflTubeSendJudgePack, type TflTubeBaweiDim,
} from './tfl-tube-send-judge-pack';
import { judgeTflTubeBawei } from './tfl-tube-bawei-verdict';
import { validateTflTubeTrueReadback, type TflTubeTrueReadback } from './tfl-tube-true-readback';
import { validateTflTubeLicenseCheck, type TflTubeLicenseCheck } from './tfl-tube-license-check';

export type TflTubeChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface TflTubeChainStage {
  stage: string; state: TflTubeChainStageState; evidence: string; pending: string | null;
}
export interface TflTubeChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: TflTubeBaweiDim[];
  commercialAll: boolean; attributionRequired: true; catalogSha256: string;
}
export interface TflTubeTrueChain {
  source: 'tfl-tube-status'; kind: 'tfl-tube-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: TflTubeChainStage[];
  sendJudgePack: TflTubeSendJudgePack;
  bawei: TflTubeChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface TflTubeTrueChainInput {
  catalog: TflTubeCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleTflTubeTrueChain(input: TflTubeTrueChainInput): TflTubeTrueChain {
  const card = validateTflTubeCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildTflTubeSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: TflTubeTrueReadback | null = input.readback === undefined
    ? null : validateTflTubeTrueReadback(card, input.readback);
  const lic: TflTubeLicenseCheck | null = input.license === undefined
    ? null : validateTflTubeLicenseCheck(sha, input.license);
  let bawei: TflTubeChainBawei;
  if (rb && lic) {
    const v = judgeTflTubeBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeTflTubeBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('tfl true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: TflTubeChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(tube模式线路清单口径非全部TfL模式/线路) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-line Status checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} lines=${rb.entries.map((e) => `${e.id}:${e.statusSeverityDescription}`).join(',')}(抓取时刻快照)` : '无真读证据',
      pending: readbackDone ? null : '待逐线真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:TfL OGL v2.0 修订,commercialAll=true 仅本源范围,须署名 Powered by TfL Open Data 及 OS/Geomni 声明,守品牌规范与流量上限,不得暗示背书']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'tfl-tube-status', kind: 'tfl-tube-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

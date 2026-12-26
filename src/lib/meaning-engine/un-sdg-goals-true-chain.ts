// 意义引擎第六十二门 UN SDG 目标目录真链总装核（CMD254·liudi-real-s6by-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 goal code 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (官方 SDG Indicators 站载 © United Nations 并链 Terms of Use,
// 未见 SDG 目标目录开放/一揽子商用再分发许可,商用停报掌舵人),
// attributionRequired=true,不冒充已售卖/已验收;
// totalResults=17 为 Goal/List includechildren=false 返回数组长度、
// 目标清单口径,样本为前三条,非全部目标明细展开;样本不收 description。
// 真读 done=官方 Goal/List 复抓 sha 全等+逐条 match 3/3,
// 不等于 gw 送判已回;逐 goal 探针 HTTP404 已登记不绕。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateUnSdgGoalsCatalogCard,
  type UnSdgGoalsCatalogCard,
} from './un-sdg-goals-catalog-card';
import {
  buildUnSdgSendJudgePack, judgeUnSdgBaweiInitial,
  type UnSdgSendJudgePack, type UnSdgBaweiDim,
} from './un-sdg-goals-send-judge-pack';
import { judgeUnSdgBawei } from './un-sdg-goals-bawei-verdict';
import {
  validateUnSdgTrueReadback,
  type UnSdgTrueReadback,
} from './un-sdg-goals-true-readback';
import {
  validateUnSdgLicenseCheck,
  type UnSdgLicenseCheck,
} from './un-sdg-goals-license-check';

export type UnSdgChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface UnSdgChainStage {
  stage: string; state: UnSdgChainStageState; evidence: string; pending: string | null;
}
export interface UnSdgChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: UnSdgBaweiDim[];
  commercialAll: false; attributionRequired: true; catalogSha256: string;
}
export interface UnSdgTrueChain {
  source: 'un-sdg-goals'; kind: 'un-sdg-goals-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: UnSdgChainStage[];
  sendJudgePack: UnSdgSendJudgePack;
  bawei: UnSdgChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: true;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface UnSdgTrueChainInput {
  catalog: UnSdgGoalsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleUnSdgTrueChain(
  input: UnSdgTrueChainInput,
): UnSdgTrueChain {
  const card = validateUnSdgGoalsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildUnSdgSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: UnSdgTrueReadback | null = input.readback === undefined
    ? null : validateUnSdgTrueReadback(card, input.readback);
  const lic: UnSdgLicenseCheck | null = input.license === undefined
    ? null : validateUnSdgLicenseCheck(sha, input.license);
  let bawei: UnSdgChainBawei;
  if (rb && lic) {
    const v = judgeUnSdgBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeUnSdgBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 true(©UN)
      commercialAll: false, attributionRequired: true, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('un-sdg-goals true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: UnSdgChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(Goal/List 数组长度清单口径,样本前三条非全部目标明细展开) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `refetch checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} goals=${rb.entries.map((e) => `${e.code}:${e.uri}`).join(',')} refetchSha256 与目录卡全等,逐 goal 探针 HTTP404 已登记不绕` : '无真读证据',
      pending: readbackDone ? null : '待官方 Goal/List 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:官方 SDG Indicators 站载 © United Nations 并链 Terms of Use,未见 SDG 目标目录开放/一揽子商用再分发许可,commercialAll=false,商用停报掌舵人,attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'un-sdg-goals', kind: 'un-sdg-goals-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: true,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

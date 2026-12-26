// 意义引擎第十五门 LOC 真链总装核（CMD254·liudi-real-s2x-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与条目 id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:真读 3/3+许可 checked-restricted+机构补齐时 8/8 pass,
// 缺任一补维仍初判 pending(5pass/3pending)不垫数;commercialAll=false
// 恒单列——馆藏权利一般不在 LOC,逐件自判,涉商用停报掌舵人,不冒充
// 商用可/已售卖/已验收;totalResults=108051 为该查询 pagination.total
// 命中总数,非全馆藏。真读 done=逐条官方记录真抓对版,不等于 gw 送判
// 已回。chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,pending 清单逐项列明,不垫数、不自销账。
import { validateLocCatalogCard, type LocCatalogCard } from './loc-catalog-card';
import {
  buildLocSendJudgePack, judgeLocBaweiInitial,
  type LocSendJudgePack, type LocBaweiDim,
} from './loc-send-judge-pack';
import { judgeLocBawei } from './loc-bawei-verdict';
import { validateLocTrueReadback, type LocTrueReadback } from './loc-true-readback';
import { validateLocLicenseCheck, type LocLicenseCheck } from './loc-license-check';

export type LocChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface LocChainStage {
  stage: string; state: LocChainStageState; evidence: string; pending: string | null;
}
export interface LocChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: LocBaweiDim[];
  commercialAll: false; catalogSha256: string;
}
export interface LocTrueChain {
  source: 'loc-search'; kind: 'loc-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryIds: string[];
  stages: LocChainStage[];
  sendJudgePack: LocSendJudgePack;
  bawei: LocChainBawei;
  baweiPass: boolean;
  commercialAll: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface LocTrueChainInput {
  catalog: LocCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleLocTrueChain(input: LocTrueChainInput): LocTrueChain {
  const card = validateLocCatalogCard(input.catalog);
  const sha = card.sha256;
  // 段2 送判包:内部校验 source/door/route/http/sha/id序,造假直接抛,不进总装
  const pack = buildLocSendJudgePack(card, { expectedSha256: sha });
  const entryIds = pack.catalog.entryIds;
  // 补维证据必须与目录卡同一把钥匙、同一批条目同序,对不上不串链
  // (防拿别批证据拼闭环);各 validator 内含 sha/序/字段对账。
  const rb: LocTrueReadback | null = input.readback === undefined
    ? null : validateLocTrueReadback(card, input.readback);
  const lic: LocLicenseCheck | null = input.license === undefined
    ? null : validateLocLicenseCheck(sha, input.license);
  // 段3 八维判定:真读+许可齐才走更新判定;缺任一仍初判 pending,不垫数。
  let bawei: LocChainBawei;
  if (rb && lic) {
    const v = judgeLocBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeLocBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('loc true-chain bawei sha mismatch');
  // 段4 真读回读:done 只认 checked/match 全对版
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryIds.length && rb.matchCount === entryIds.length;
  const stages: LocChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(查询命中总数,非全馆藏) sample=${pack.catalog.sampleCount} ids=${entryIds.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=false`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `逐条官方记录真抓 checked=${rb.checked} match=${rb.matchCount}/${entryIds.length} trueReadback=${rb.trueReadback}` : '无真读证据',
      pending: readbackDone ? null : '待逐条官方记录真抓回读对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:loc.gov/legal checked-restricted,commercialAll=false——馆藏权利一般不在 LOC,逐件自判,涉商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'loc-search', kind: 'loc-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryIds, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

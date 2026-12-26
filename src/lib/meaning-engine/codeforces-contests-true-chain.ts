// 意义引擎第一百二十一门 Codeforces Contests 竞赛目录真链总装核（CMD254·liudi-real-s6i6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与竞赛序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方 Terms 明文禁止 selling/sublicensing/
// otherwise commercializing any Website material,无一揽子商用
// 再分发声明),attributionRequired=false,商用停报掌舵人,不冒充
// 已售卖/已验收;totalResults=2185(result 数组长度、gym=false
// 口径,样本为前三条,非全部竞赛明细);样本只收
// id/name/type/phase/durationSeconds/startTimeSeconds,frozen/
// relativeTimeSeconds 不收。真读 done=官方 contest.list 复抓
// totalResults 未漂移+前三条 match 3/3(复抓 sha 仅因
// relativeTimeSeconds 逐秒漂移而不同,如实记录不冒充全等),不等
// 于 gw 送判已回。chainClosed 只在 delivered+八维pass+真读done
// 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateCodeforcesContestsCatalogCard, type CodeforcesContestsCatalogCard,
} from './codeforces-contests-catalog-card';
import {
  buildCodeforcesContestsSendJudgePack, judgeCodeforcesContestsBaweiInitial,
  type CodeforcesContestsSendJudgePack, type CodeforcesContestsBaweiDim,
} from './codeforces-contests-send-judge-pack';
import { judgeCodeforcesContestsBawei } from './codeforces-contests-bawei-verdict';
import {
  validateCodeforcesContestsTrueReadback, type CodeforcesContestsTrueReadback,
} from './codeforces-contests-true-readback';
import {
  validateCodeforcesContestsLicenseCheck, type CodeforcesContestsLicenseCheck,
} from './codeforces-contests-license-check';

export type CodeforcesContestsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface CodeforcesContestsChainStage {
  stage: string; state: CodeforcesContestsChainStageState; evidence: string; pending: string | null;
}
export interface CodeforcesContestsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: CodeforcesContestsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface CodeforcesContestsTrueChain {
  source: 'codeforces-contests'; kind: 'codeforces-contests-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: CodeforcesContestsChainStage[];
  sendJudgePack: CodeforcesContestsSendJudgePack;
  bawei: CodeforcesContestsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface CodeforcesContestsTrueChainInput {
  catalog: CodeforcesContestsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleCodeforcesContestsTrueChain(
  input: CodeforcesContestsTrueChainInput,
): CodeforcesContestsTrueChain {
  const card = validateCodeforcesContestsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildCodeforcesContestsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: CodeforcesContestsTrueReadback | null = input.readback === undefined
    ? null : validateCodeforcesContestsTrueReadback(card, input.readback);
  const lic: CodeforcesContestsLicenseCheck | null = input.license === undefined
    ? null : validateCodeforcesContestsLicenseCheck(sha, input.license);
  let bawei: CodeforcesContestsChainBawei;
  if (rb && lic) {
    const v = judgeCodeforcesContestsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeCodeforcesContestsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false;署名义务未核不假设
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('codeforces-contests true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: CodeforcesContestsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(result数组长度gym=false口径,样本前三条非全部竞赛明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `contest.list checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256}(仅relativeTimeSeconds漂移) entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方 contest.list 复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(官方 Terms 禁止 selling/sublicensing/otherwise commercializing any Website material,无一揽子商用再分发声明),attributionRequired=false,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'codeforces-contests', kind: 'codeforces-contests-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

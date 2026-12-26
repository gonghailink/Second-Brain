// 意义引擎第四十六门 MLB 球队真链总装核（CMD254·liudi-real-s1be-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 team id 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (MLBAM 专有 Materials,仅个人非商用非批量使用,其他/商用须
// MLBAM 事先书面授权停报掌舵人),attributionRequired=false
// (条款未设署名义务),不冒充已售卖/已验收;
// totalResults=30 为 sportId=1 Major League Baseball 2026 赛季
// 球队清单查询口径,非全部棒球球队/全部历史球队。
// 真读 done=逐 id teams/{id} 真抓 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateMlbTeamsCatalogCard,
  type MlbTeamsCatalogCard,
} from './mlb-teams-catalog-card';
import {
  buildMlbTeamsSendJudgePack, judgeMlbTeamsBaweiInitial,
  type MlbTeamsSendJudgePack, type MlbTeamsBaweiDim,
} from './mlb-teams-send-judge-pack';
import { judgeMlbTeamsBawei } from './mlb-teams-bawei-verdict';
import {
  validateMlbTeamsTrueReadback,
  type MlbTeamsTrueReadback,
} from './mlb-teams-true-readback';
import {
  validateMlbTeamsLicenseCheck,
  type MlbTeamsLicenseCheck,
} from './mlb-teams-license-check';

export type MlbTeamsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface MlbTeamsChainStage {
  stage: string; state: MlbTeamsChainStageState; evidence: string; pending: string | null;
}
export interface MlbTeamsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: MlbTeamsBaweiDim[];
  commercialAll: false; attributionRequired: false; catalogSha256: string;
}
export interface MlbTeamsTrueChain {
  source: 'mlb-teams'; kind: 'mlb-teams-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: MlbTeamsChainStage[];
  sendJudgePack: MlbTeamsSendJudgePack;
  bawei: MlbTeamsChainBawei;
  baweiPass: boolean;
  commercialAll: false; attributionRequired: false;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface MlbTeamsTrueChainInput {
  catalog: MlbTeamsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleMlbTeamsTrueChain(
  input: MlbTeamsTrueChainInput,
): MlbTeamsTrueChain {
  const card = validateMlbTeamsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildMlbTeamsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: MlbTeamsTrueReadback | null = input.readback === undefined
    ? null : validateMlbTeamsTrueReadback(card, input.readback);
  const lic: MlbTeamsLicenseCheck | null = input.license === undefined
    ? null : validateMlbTeamsLicenseCheck(sha, input.license);
  let bawei: MlbTeamsChainBawei;
  if (rb && lic) {
    const v = judgeMlbTeamsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeMlbTeamsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用:commercialAll=false,署名义务恒 false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('mlb-teams true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: MlbTeamsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(sportId=1 2026赛季球队清单查询口径非全部棒球球队) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-team checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} teams=${rb.entries.map((e) => `${e.id}:${e.name}(${e.abbreviation},${e.divisionName},${e.firstYearOfPlay})`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 id 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:MLBAM 专有 Materials 仅个人非商用非批量,commercialAll=false,其他/商用须 MLBAM 事先书面授权停报掌舵人,attributionRequired=false']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'mlb-teams', kind: 'mlb-teams-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: false, attributionRequired: false,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

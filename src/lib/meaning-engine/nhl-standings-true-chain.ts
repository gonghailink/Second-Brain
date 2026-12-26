// 意义引擎第一百三十五门 NHL 官方积分榜真链总装核（CMD254·liudi-real-s3j6-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与前三队序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted:non-commercial informational personal use only,
// 商用须 NHL express written approval,停报掌舵人),
// attributionRequired=false 单列;
// 接口未给总数 totalResults=null 诚实不垫数(standings/now 口径,
// 样本前三队 EDM/CAR/MIN 非全部球队明细);
// 样本只收队名/分区/战绩积分进失球,不收 logo/place/home/road/l10/streak。
// 真读 done=复抓同字节+逐条 match 3/3,sha 因 standingsDateTimeUtc
// 时间戳字段漂移如实记,不冒充全等,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,
// 未真送达前恒 false,不垫数、不自销账。
import {
  validateNhlStandingsCatalogCard, type NhlStandingsCatalogCard,
} from './nhl-standings-catalog-card';
import {
  buildNhlStandingsSendJudgePack, judgeNhlStandingsBaweiInitial,
  type NhlStandingsSendJudgePack, type NhlStandingsBaweiDim,
} from './nhl-standings-send-judge-pack';
import { judgeNhlStandingsBawei } from './nhl-standings-bawei-verdict';
import {
  validateNhlStandingsTrueReadback, type NhlStandingsTrueReadback,
} from './nhl-standings-true-readback';
import {
  validateNhlStandingsLicenseCheck, type NhlStandingsLicenseCheck,
} from './nhl-standings-license-check';

export type NhlStandingsChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface NhlStandingsChainStage {
  stage: string; state: NhlStandingsChainStageState; evidence: string; pending: string | null;
}
export interface NhlStandingsChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: NhlStandingsBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface NhlStandingsTrueChain {
  source: 'nhl-standings'; kind: 'nhl-standings-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: NhlStandingsChainStage[];
  sendJudgePack: NhlStandingsSendJudgePack;
  bawei: NhlStandingsChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface NhlStandingsTrueChainInput {
  catalog: NhlStandingsCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleNhlStandingsTrueChain(
  input: NhlStandingsTrueChainInput,
): NhlStandingsTrueChain {
  const card = validateNhlStandingsCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildNhlStandingsSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: NhlStandingsTrueReadback | null = input.readback === undefined
    ? null : validateNhlStandingsTrueReadback(card, input.readback);
  const lic: NhlStandingsLicenseCheck | null = input.license === undefined
    ? null : validateNhlStandingsLicenseCheck(sha, input.license);
  let bawei: NhlStandingsChainBawei;
  if (rb && lic) {
    const v = judgeNhlStandingsBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeNhlStandingsBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('nhl-standings true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: NhlStandingsChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给总数不垫数,standings/now 口径,样本前三队非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=null refetchBytes=${rb.refetchBytes} refetchSha256=${rb.refetchSha256} shaDrift=standingsDateTimeUtc entries=${rb.entries.map((e) => e.teamAbbrev).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false,non-commercial informational personal use only,商用须 NHL express written approval 停报掌舵人,attributionRequired=false,非无条件']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'nhl-standings', kind: 'nhl-standings-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

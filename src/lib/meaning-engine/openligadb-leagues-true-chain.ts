// 意义引擎第一百零二门 OpenLigaDB 足球联赛清单真链总装核（CMD254·liudi-real-s6g4-1225）
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与 leagueId 序(目录卡=真读同序,许可同 sha)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,体育数据 ODbL 1.0 条件商用:署名 OpenLigaDB、
// 衍生数据库 Share-Alike、不得技术封锁,俱乐部名称/徽章/logo 与
// 外部图形不在许可内,非无条件一揽子),attributionRequired=true;
// totalResults=853 为返回数组长度、可用联赛清单口径,样本为清单
// 前三条,非全部联赛明细;样本只收 leagueId/leagueName/
// leagueShortcut/leagueSeason/sportName,不收 teamIconUrl。
// 真读 done=清单复抓 sha 全等 + 逐 shortcut/season 官方
// /getmatchdata/{shortcut}/{season} 真抓 match 3/3,
// 不等于 gw 送判已回。chainClosed 只在 delivered+八维pass+
// 真读done 全齐才 true,未真送达前恒 false,不垫数、不自销账。
import {
  validateOpenligadbLeaguesCatalogCard, type OpenligadbLeaguesCatalogCard,
} from './openligadb-leagues-catalog-card';
import {
  buildOpenligadbLeaguesSendJudgePack, judgeOpenligadbLeaguesBaweiInitial,
  type OpenligadbLeaguesSendJudgePack, type OpenligadbLeaguesBaweiDim,
} from './openligadb-leagues-send-judge-pack';
import { judgeOpenligadbLeaguesBawei } from './openligadb-leagues-bawei-verdict';
import {
  validateOpenligadbLeaguesTrueReadback, type OpenligadbLeaguesTrueReadback,
} from './openligadb-leagues-true-readback';
import {
  validateOpenligadbLeaguesLicenseCheck, type OpenligadbLeaguesLicenseCheck,
} from './openligadb-leagues-license-check';

export type OpenligadbLeaguesChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface OpenligadbLeaguesChainStage {
  stage: string; state: OpenligadbLeaguesChainStageState; evidence: string; pending: string | null;
}
export interface OpenligadbLeaguesChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: OpenligadbLeaguesBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface OpenligadbLeaguesTrueChain {
  source: 'openligadb-leagues'; kind: 'openligadb-leagues-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: number[];
  stages: OpenligadbLeaguesChainStage[];
  sendJudgePack: OpenligadbLeaguesSendJudgePack;
  bawei: OpenligadbLeaguesChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface OpenligadbLeaguesTrueChainInput {
  catalog: OpenligadbLeaguesCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleOpenligadbLeaguesTrueChain(
  input: OpenligadbLeaguesTrueChainInput,
): OpenligadbLeaguesTrueChain {
  const card = validateOpenligadbLeaguesCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildOpenligadbLeaguesSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: OpenligadbLeaguesTrueReadback | null = input.readback === undefined
    ? null : validateOpenligadbLeaguesTrueReadback(card, input.readback);
  const lic: OpenligadbLeaguesLicenseCheck | null = input.license === undefined
    ? null : validateOpenligadbLeaguesLicenseCheck(sha, input.license);
  let bawei: OpenligadbLeaguesChainBawei;
  if (rb && lic) {
    const v = judgeOpenligadbLeaguesBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeOpenligadbLeaguesBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      // 缺补维不假设商用/署名:commercialAll=false,attributionRequired=false
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('openligadb-leagues true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: OpenligadbLeaguesChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=${pack.catalog.totalResults}(返回数组长度可用联赛清单口径,样本清单前三条非全部联赛明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `per-shortcut-season checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchTotalResults=${rb.refetchTotalResults} refetchSha equal catalog entries=${rb.entries.map((e) => `${e.leagueId}:${e.leagueShortcut}/${e.leagueSeason}`).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待逐 shortcut/season 官方 /getmatchdata/{shortcut}/{season} 真抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(ODbL 1.0 条件商用须署名+Share-Alike,俱乐部名称/logo/外部图形不在许可内),attributionRequired=true']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'openligadb-leagues', kind: 'openligadb-leagues-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

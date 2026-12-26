// 意义引擎第一百六十五门 Lichess 子弹棋排行榜真链总装核
// (CMD254·liudi-real-s1m23-1225)
// 串:登记目录卡→gw/阿拉丁送判包→八维判定→真读回读,逐段对账同一
// catalogSha256 与样本序(ediz_gurel 3364 GM / knightcheckshadow 3341 /
// heisenberg01 3305 FM)。
// 诚实口径:送判包 ready≠已送达(delivered 恒 false,未经 gw 发出);
// 八维 verdict:机构+许可+真读补维齐时 8/8 pass(baweiPass=true),
// 缺任一补维仍初判 5pass/3pending 不垫数;commercialAll=false
// (checked-restricted,官方开源仓 COPYING 明示 lila 软件为 GNU AGPL
// v3 or later 软件许可非数据许可,官方 open database 页明示数据库导出
// 为 Creative Commons CC0;本样本排行榜 API 元数据用户名/评级/称号
// 未见 blanket 再分发许可授予,官方 terms 页 HTTP403 挑战页未绕),
// attributionRequired=true,商用停报掌舵人,不冒充已售卖/已验收;
// 接口未给排行榜总数 totalResults=null 不垫数,样本前三非全部明细;
// 样本只收 id/username/rating/progress/title,不收个人资料/对局/邮箱。
// 真读 done=复抓同字节 335B+sha 全等+身份 match 3/3,不等于 gw 送判已回。
// chainClosed 只在 delivered+八维pass+真读done 全齐才 true,未真送达前恒 false。
import {
  validateLichessLeaderboardCatalogCard, type LichessLeaderboardCatalogCard,
} from './lichess-leaderboard-catalog-card';
import {
  buildLichessLeaderboardSendJudgePack, judgeLichessLeaderboardBaweiInitial,
  type LichessLeaderboardSendJudgePack, type LichessLeaderboardBaweiDim,
} from './lichess-leaderboard-send-judge-pack';
import { judgeLichessLeaderboardBawei } from './lichess-leaderboard-bawei-verdict';
import {
  validateLichessLeaderboardTrueReadback, type LichessLeaderboardTrueReadback,
} from './lichess-leaderboard-true-readback';
import {
  validateLichessLeaderboardLicenseCheck, type LichessLeaderboardLicenseCheck,
} from './lichess-leaderboard-license-check';

export type LichessLeaderboardChainStageState = 'done' | 'ready' | 'pending' | 'fail';
export interface LichessLeaderboardChainStage {
  stage: string; state: LichessLeaderboardChainStageState; evidence: string; pending: string | null;
}
export interface LichessLeaderboardChainBawei {
  verdict: 'pass' | 'pending' | 'fail'; passCount: number;
  pendingDims: string[]; failedDims: string[]; dims: LichessLeaderboardBaweiDim[];
  commercialAll: boolean; attributionRequired: boolean; catalogSha256: string;
}
export interface LichessLeaderboardTrueChain {
  source: 'lichess-leaderboard'; kind: 'lichess-leaderboard-true-chain'; cmd: 'CMD20261225254';
  catalogSha256: string; entryKeys: string[];
  stages: LichessLeaderboardChainStage[];
  sendJudgePack: LichessLeaderboardSendJudgePack;
  bawei: LichessLeaderboardChainBawei;
  baweiPass: boolean;
  commercialAll: boolean; attributionRequired: boolean;
  delivered: false; chainClosed: false;
  pendingItems: string[];
  accepted: false; price: null;
}
export interface LichessLeaderboardTrueChainInput {
  catalog: LichessLeaderboardCatalogCard;
  readback?: unknown;
  license?: unknown;
}
export function assembleLichessLeaderboardTrueChain(
  input: LichessLeaderboardTrueChainInput,
): LichessLeaderboardTrueChain {
  const card = validateLichessLeaderboardCatalogCard(input.catalog);
  const sha = card.sha256;
  const pack = buildLichessLeaderboardSendJudgePack(card, { expectedSha256: sha });
  const entryKeys = pack.catalog.entryKeys;
  const rb: LichessLeaderboardTrueReadback | null = input.readback === undefined
    ? null : validateLichessLeaderboardTrueReadback(card, input.readback);
  const lic: LichessLeaderboardLicenseCheck | null = input.license === undefined
    ? null : validateLichessLeaderboardLicenseCheck(sha, input.license);
  let bawei: LichessLeaderboardChainBawei;
  if (rb && lic) {
    const v = judgeLichessLeaderboardBawei(card, rb, lic);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: v.commercialAll, attributionRequired: v.attributionRequired,
      catalogSha256: v.catalogSha256,
    };
  } else {
    const v = judgeLichessLeaderboardBaweiInitial(card);
    bawei = {
      verdict: v.verdict,
      passCount: v.dims.filter((d) => d.state === 'pass').length,
      pendingDims: v.pendingDims, failedDims: v.failedDims, dims: v.dims,
      commercialAll: false, attributionRequired: false, catalogSha256: v.catalogSha256,
    };
  }
  if (bawei.catalogSha256 !== sha) throw new Error('lichess-leaderboard true-chain bawei sha mismatch');
  const readbackDone = !!rb && rb.trueReadback === 'done'
    && rb.checked === entryKeys.length && rb.matchCount === entryKeys.length;
  const stages: LichessLeaderboardChainStage[] = [
    { stage: '登记目录卡', state: 'done',
      evidence: `official-open-api http=200 bytes=${pack.catalog.bytes} totalResults=null(接口未给排行榜总数不垫数,样本前三非全部明细) sample=${pack.catalog.sampleCount} entries=${entryKeys.join(',')} sha256=${sha}`,
      pending: null },
    { stage: 'gw/阿拉丁送判', state: 'ready',
      evidence: `pack route=${pack.route} keyIssuer=${pack.keyIssuer} sendJudge=${pack.sendJudge} delivered=${pack.delivered} direct=${pack.directConnection}`,
      pending: '待经 gw 真发出并拿到阿拉丁/gw 回执(delivered=false,不冒充已送达)' },
    { stage: '八维判定', state: bawei.verdict === 'pass' ? 'done' : bawei.verdict === 'fail' ? 'fail' : 'pending',
      evidence: `verdict=${bawei.verdict} pass=${bawei.passCount}/8 pendingDims=${bawei.pendingDims.join(',') || '无'} failedDims=${bawei.failedDims.join(',') || '无'} commercialAll=${bawei.commercialAll} attributionRequired=${bawei.attributionRequired}`,
      pending: bawei.pendingDims.length ? `待补维:${bawei.pendingDims.join(',')}` : null },
    { stage: '真读回读', state: readbackDone ? 'done' : 'pending',
      evidence: rb ? `checked=${rb.checked} match=${rb.matchCount}/${entryKeys.length} trueReadback=${rb.trueReadback} refetchBytes=${rb.refetchBytes} refetchTotalResults=${rb.refetchTotalResults} refetchSha256=${rb.refetchSha256} entries=${rb.entries.map((e) => e.id).join(',')}` : '无真读证据',
      pending: readbackDone ? null : '待官方端点复抓回读逐条对版' },
  ];
  const pendingItems: string[] = [
    'gw/阿拉丁送判未真送达:送判包 ready 待经 gw 发出,delivered=false',
    ...bawei.dims.filter((d) => d.state === 'pending' && d.missing)
      .map((d) => `八维·${d.dim}:${d.missing}`),
    ...(lic
      ? ['许可商用口径:checked-restricted,commercialAll=false(排行榜 API 元数据未见 blanket 再分发许可授予),attributionRequired=true,商用停报掌舵人']
      : []),
    ...(readbackDone ? [] : ['真读回读未齐']),
    '指挥官验收未销账:accepted=false price=null local-unpushed',
  ];
  return {
    source: 'lichess-leaderboard', kind: 'lichess-leaderboard-true-chain', cmd: 'CMD20261225254',
    catalogSha256: sha, entryKeys, stages,
    sendJudgePack: pack, bawei,
    baweiPass: bawei.verdict === 'pass' && bawei.pendingDims.length === 0
      && bawei.failedDims.length === 0,
    commercialAll: bawei.commercialAll, attributionRequired: bawei.attributionRequired,
    delivered: false, chainClosed: false,
    pendingItems, accepted: false, price: null,
  };
}

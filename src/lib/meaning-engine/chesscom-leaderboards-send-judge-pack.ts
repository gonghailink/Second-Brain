// 意义引擎第一百二十五门 Chess.com 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2j1-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=50 为 daily 类返回数组长度口径（排行榜上限，非全部玩家明细），
// 样本为 daily 前三条；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名
// 垫机构核查）；许可 unchecked 恒 pending，商用不假设；样本只收
// playerId/rank/score/countryCode/winCount/lossCount/drawCount，不收个人标识。
import {
  validateChesscomLeaderboardsCatalogCard,
  type ChesscomLeaderboardsCatalogCard,
} from './chesscom-leaderboards-catalog-card';
import {
  CHESSCOM_LEADERBOARDS_ENDPOINT,
  type ChesscomLeaderboardEntry,
} from './chesscom-leaderboards-catalog-draft';
export type ChesscomLeaderboardsSendJudgeState = 'pending' | 'ready';
export type ChesscomLeaderboardsDimState = 'pass' | 'pending' | 'fail';
export interface ChesscomLeaderboardsBaweiDim { dim: string; state: ChesscomLeaderboardsDimState; evidence: string; missing: string | null; }
export interface ChesscomLeaderboardsBaweiInitialVerdict {
  source: 'chesscom-leaderboards'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ChesscomLeaderboardsBaweiDim[]; verdict: ChesscomLeaderboardsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ChesscomLeaderboardsSendJudgePack {
  kind: 'chesscom-leaderboards-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'chesscom-leaderboards'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ChesscomLeaderboardEntry[]; baweiInitial: ChesscomLeaderboardsBaweiInitialVerdict;
}
export function transitionChesscomLeaderboardsSendJudge(
  from: ChesscomLeaderboardsSendJudgeState, to: ChesscomLeaderboardsSendJudgeState,
): ChesscomLeaderboardsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`chesscom-leaderboards sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeChesscomLeaderboardsBaweiInitial(
  card: ChesscomLeaderboardsCatalogCard,
): ChesscomLeaderboardsBaweiInitialVerdict {
  const c = validateChesscomLeaderboardsCatalogCard(card);
  const e = c.entries;
  const dims: ChesscomLeaderboardsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.chess.com pub leaderboards,运营机构归属未核,不拿域名垫数',
      missing: '待补:Chess.com 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CHESSCOM_LEADERBOARDS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(daily 类返回数组长度口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Chess.com 排行榜目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Chess.com官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.chess.com/pub/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.playerId > 0 && x.rank > 0
        && x.score > 0 && /^[A-Z]{2}$/.test(x.countryCode)
        && x.winCount >= 0 && x.lossCount >= 0 && x.drawCount >= 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.playerId}:rank${x.rank}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Chess.com 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'chesscom-leaderboards', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildChesscomLeaderboardsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ChesscomLeaderboardsSendJudgePack {
  const c = validateChesscomLeaderboardsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('chesscom-leaderboards catalog sha256 mismatch');
  }
  const baweiInitial = judgeChesscomLeaderboardsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`chesscom-leaderboards bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'chesscom-leaderboards-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionChesscomLeaderboardsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'chesscom-leaderboards', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.playerId}:rank${x.rank}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ChesscomLeaderboardsCatalogCard };

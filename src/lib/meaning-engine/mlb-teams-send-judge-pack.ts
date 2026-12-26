// 意义引擎第四十六门 MLB 球队目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1bc-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=30 为 sportId=1 查询口径，非全部棒球球队/全部历史球队；
// 样本条目无机构字段，机构归属诚实 pending 不垫数；样本内含 MLB Advanced Media
// 版权声明，许可未核恒 pending，商用不假设。
import {
  validateMlbTeamsCatalogCard,
  type MlbTeamsCatalogCard,
} from './mlb-teams-catalog-card';
import {
  MLB_TEAMS_ENDPOINT,
  type MlbTeamsEntry,
} from './mlb-teams-catalog-draft';
export type MlbTeamsSendJudgeState = 'pending' | 'ready';
export type MlbTeamsDimState = 'pass' | 'pending' | 'fail';
export interface MlbTeamsBaweiDim { dim: string; state: MlbTeamsDimState; evidence: string; missing: string | null; }
export interface MlbTeamsBaweiInitialVerdict {
  source: 'mlb-teams'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MlbTeamsBaweiDim[]; verdict: MlbTeamsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MlbTeamsSendJudgePack {
  kind: 'mlb-teams-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'mlb-teams'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: MlbTeamsEntry[]; baweiInitial: MlbTeamsBaweiInitialVerdict;
}
export function transitionMlbTeamsSendJudge(
  from: MlbTeamsSendJudgeState, to: MlbTeamsSendJudgeState,
): MlbTeamsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`mlb-teams sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMlbTeamsBaweiInitial(
  card: MlbTeamsCatalogCard,
): MlbTeamsBaweiInitialVerdict {
  const c = validateMlbTeamsCatalogCard(card);
  const e = c.entries;
  const dims: MlbTeamsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(2026 赛季球队清单抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 id/name/abbreviation/locationName/league/division/firstYearOfPlay/active,无机构字段,不拿 statsapi.mlb.com 托管域名垫数',
      missing: '待补:MLB/MLB Advanced Media 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === MLB_TEAMS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(sportId=1 查询口径非全部棒球球队)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '样本内含 MLB Advanced Media 版权声明,目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:MLB Stats API 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'MLB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://statsapi.mlb.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.id) && x.id > 0 && !!x.name && !!x.abbreviation && !!x.leagueName && !!x.divisionName) ? 'pass' : 'fail',
      evidence: `teams=${e.map(x => `${x.id}:${x.name}(${x.abbreviation},${x.divisionName},${x.firstYearOfPlay})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读球队原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'mlb-teams', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMlbTeamsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MlbTeamsSendJudgePack {
  const c = validateMlbTeamsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('mlb-teams catalog sha256 mismatch');
  }
  const baweiInitial = judgeMlbTeamsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`mlb-teams bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'mlb-teams-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionMlbTeamsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'mlb-teams', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MlbTeamsCatalogCard };

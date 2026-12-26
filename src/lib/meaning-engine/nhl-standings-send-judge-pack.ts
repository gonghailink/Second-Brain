// 意义引擎第一百三十五门 NHL 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3j4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数 totalResults=null 不垫数，样本前三队非全部球队明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本只收队名/分区/战绩积分进失球，不收 logo/place/home/road/l10/streak。
import {
  validateNhlStandingsCatalogCard,
  type NhlStandingsCatalogCard,
} from './nhl-standings-catalog-card';
import {
  NHL_STANDINGS_ENDPOINT,
  type NhlStandingsEntry,
} from './nhl-standings-catalog-draft';
export type NhlStandingsSendJudgeState = 'pending' | 'ready';
export type NhlStandingsDimState = 'pass' | 'pending' | 'fail';
export interface NhlStandingsBaweiDim { dim: string; state: NhlStandingsDimState; evidence: string; missing: string | null; }
export interface NhlStandingsBaweiInitialVerdict {
  source: 'nhl-standings'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NhlStandingsBaweiDim[]; verdict: NhlStandingsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NhlStandingsSendJudgePack {
  kind: 'nhl-standings-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nhl-standings'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NhlStandingsEntry[]; baweiInitial: NhlStandingsBaweiInitialVerdict;
}
export function transitionNhlStandingsSendJudge(
  from: NhlStandingsSendJudgeState, to: NhlStandingsSendJudgeState,
): NhlStandingsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nhl-standings sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNhlStandingsBaweiInitial(
  card: NhlStandingsCatalogCard,
): NhlStandingsBaweiInitialVerdict {
  const c = validateNhlStandingsCatalogCard(card);
  const e = c.entries;
  const dims: NhlStandingsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api-web.nhle.com 官方积分榜,运营机构归属未核,不拿域名垫数',
      missing: '待补:NHL 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NHL_STANDINGS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三队非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:NHL 积分榜数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NHL官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api-web.nhle.com/v1/standings/now') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.gamesPlayed > 0 && x.points >= 0
        && x.wins + x.losses + x.otLosses <= x.gamesPlayed) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.teamAbbrev}:${x.points}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 NHL 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nhl-standings', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNhlStandingsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NhlStandingsSendJudgePack {
  const c = validateNhlStandingsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nhl-standings catalog sha256 mismatch');
  }
  const baweiInitial = judgeNhlStandingsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nhl-standings bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nhl-standings-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionNhlStandingsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nhl-standings', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.teamAbbrev}:${x.points}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NhlStandingsCatalogCard };

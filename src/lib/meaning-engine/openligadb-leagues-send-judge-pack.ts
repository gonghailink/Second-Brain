// 意义引擎第一百零二门 OpenLigaDB 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6g2-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=853 为返回数组长度、可用联赛清单口径，样本为清单前三条，
// 非全部联赛明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名
// 垫机构核查）；许可未核恒 pending，商用不假设；样本只收
// leagueId/leagueName/leagueShortcut/leagueSeason/sportName。
import {
  validateOpenligadbLeaguesCatalogCard,
  type OpenligadbLeaguesCatalogCard,
} from './openligadb-leagues-catalog-card';
import {
  OPENLIGADB_LEAGUES_ENDPOINT,
  type OpenligadbLeagueEntry,
} from './openligadb-leagues-catalog-draft';
export type OpenligadbLeaguesSendJudgeState = 'pending' | 'ready';
export type OpenligadbLeaguesDimState = 'pass' | 'pending' | 'fail';
export interface OpenligadbLeaguesBaweiDim { dim: string; state: OpenligadbLeaguesDimState; evidence: string; missing: string | null; }
export interface OpenligadbLeaguesBaweiInitialVerdict {
  source: 'openligadb-leagues'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenligadbLeaguesBaweiDim[]; verdict: OpenligadbLeaguesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenligadbLeaguesSendJudgePack {
  kind: 'openligadb-leagues-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'openligadb-leagues'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: OpenligadbLeagueEntry[]; baweiInitial: OpenligadbLeaguesBaweiInitialVerdict;
}
export function transitionOpenligadbLeaguesSendJudge(
  from: OpenligadbLeaguesSendJudgeState, to: OpenligadbLeaguesSendJudgeState,
): OpenligadbLeaguesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`openligadb-leagues sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenligadbLeaguesBaweiInitial(
  card: OpenligadbLeaguesCatalogCard,
): OpenligadbLeaguesBaweiInitialVerdict {
  const c = validateOpenligadbLeaguesCatalogCard(card);
  const e = c.entries;
  const dims: OpenligadbLeaguesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.openligadb.de 官方 getavailableleagues API,运营机构归属未核,不拿域名垫数',
      missing: '待补:OpenLigaDB 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENLIGADB_LEAGUES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(返回数组长度可用联赛清单口径,样本清单前三条非全部联赛明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:OpenLigaDB 联赛目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'OpenLigaDB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.openligadb.de/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.leagueId) && x.leagueId > 0
        && x.leagueName.length > 0 && x.leagueShortcut.length > 0
        && /^\d{4}$/.test(x.leagueSeason) && x.sportName.length > 0) ? 'pass' : 'fail',
      evidence: `leagueIds=${e.map(x => x.leagueId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 OpenLigaDB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'openligadb-leagues', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenligadbLeaguesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenligadbLeaguesSendJudgePack {
  const c = validateOpenligadbLeaguesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('openligadb-leagues catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenligadbLeaguesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`openligadb-leagues bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'openligadb-leagues-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionOpenligadbLeaguesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'openligadb-leagues', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.leagueId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenligadbLeaguesCatalogCard };

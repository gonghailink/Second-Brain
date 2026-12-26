// 意义引擎第一百二十一门 Codeforces Contests 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6i4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=2185 为 result 数组长度、gym=false 口径，样本为前三条，非全部
// 竞赛明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可 unchecked 恒 pending，商用不假设；样本只收
// id/name/type/phase/durationSeconds/startTimeSeconds。
import {
  validateCodeforcesContestsCatalogCard,
  type CodeforcesContestsCatalogCard,
} from './codeforces-contests-catalog-card';
import {
  CODEFORCES_CONTESTS_ENDPOINT,
  type CodeforcesContest,
} from './codeforces-contests-catalog-draft';
export type CodeforcesContestsSendJudgeState = 'pending' | 'ready';
export type CodeforcesContestsDimState = 'pass' | 'pending' | 'fail';
export interface CodeforcesContestsBaweiDim { dim: string; state: CodeforcesContestsDimState; evidence: string; missing: string | null; }
export interface CodeforcesContestsBaweiInitialVerdict {
  source: 'codeforces-contests'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CodeforcesContestsBaweiDim[]; verdict: CodeforcesContestsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CodeforcesContestsSendJudgePack {
  kind: 'codeforces-contests-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'codeforces-contests'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CodeforcesContest[]; baweiInitial: CodeforcesContestsBaweiInitialVerdict;
}
export function transitionCodeforcesContestsSendJudge(
  from: CodeforcesContestsSendJudgeState, to: CodeforcesContestsSendJudgeState,
): CodeforcesContestsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`codeforces-contests sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCodeforcesContestsBaweiInitial(
  card: CodeforcesContestsCatalogCard,
): CodeforcesContestsBaweiInitialVerdict {
  const c = validateCodeforcesContestsCatalogCard(card);
  const e = c.entries;
  const dims: CodeforcesContestsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 codeforces.com api contest.list,运营机构归属未核,不拿域名垫数',
      missing: '待补:Codeforces 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CODEFORCES_CONTESTS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(result数组长度gym=false口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Codeforces 竞赛目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Codeforces官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://codeforces.com/api/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.type === 'CF' && x.phase === 'BEFORE'
        && x.durationSeconds > 0 && x.startTimeSeconds > 0 && x.name.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.name}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Codeforces 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'codeforces-contests', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCodeforcesContestsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CodeforcesContestsSendJudgePack {
  const c = validateCodeforcesContestsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('codeforces-contests catalog sha256 mismatch');
  }
  const baweiInitial = judgeCodeforcesContestsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`codeforces-contests bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'codeforces-contests-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionCodeforcesContestsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'codeforces-contests', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.name}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CodeforcesContestsCatalogCard };

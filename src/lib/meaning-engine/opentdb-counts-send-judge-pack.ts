// 意义引擎第一百三十二门 OpenTDB 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6j7-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=21783 为 overall 全局计数口径，样本前三类非全部 24 类明细；
// 机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可 unchecked 恒 pending，商用不假设；样本只收类目计数不收题目/答案。
import {
  validateOpenTdbCountsCatalogCard,
  type OpenTdbCountsCatalogCard,
} from './opentdb-counts-catalog-card';
import {
  OPENTDB_COUNTS_ENDPOINT,
  type OpenTdbCategoryEntry,
} from './opentdb-counts-catalog-draft';
export type OpenTdbCountsSendJudgeState = 'pending' | 'ready';
export type OpenTdbCountsDimState = 'pass' | 'pending' | 'fail';
export interface OpenTdbCountsBaweiDim { dim: string; state: OpenTdbCountsDimState; evidence: string; missing: string | null; }
export interface OpenTdbCountsBaweiInitialVerdict {
  source: 'opentdb-counts'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenTdbCountsBaweiDim[]; verdict: OpenTdbCountsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenTdbCountsSendJudgePack {
  kind: 'opentdb-counts-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'opentdb-counts'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OpenTdbCategoryEntry[]; baweiInitial: OpenTdbCountsBaweiInitialVerdict;
}
export function transitionOpenTdbCountsSendJudge(
  from: OpenTdbCountsSendJudgeState, to: OpenTdbCountsSendJudgeState,
): OpenTdbCountsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`opentdb-counts sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenTdbCountsBaweiInitial(
  card: OpenTdbCountsCatalogCard,
): OpenTdbCountsBaweiInitialVerdict {
  const c = validateOpenTdbCountsCatalogCard(card);
  const e = c.entries;
  const dims: OpenTdbCountsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 opentdb.com 全局计数,运营机构归属未核,不拿域名垫数',
      missing: '待补:Open Trivia DB 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENTDB_COUNTS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(overall 全局计数口径,样本前三类非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:OpenTDB 题库计数许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'OpenTDB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://opentdb.com/api_count_global.php') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.categoryId > 0 && x.totalQuestions > 0
        && x.pendingQuestions >= 0 && x.verifiedQuestions >= 0 && x.rejectedQuestions >= 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.categoryId}:${x.totalQuestions}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 OpenTDB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'opentdb-counts', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenTdbCountsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenTdbCountsSendJudgePack {
  const c = validateOpenTdbCountsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('opentdb-counts catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenTdbCountsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`opentdb-counts bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'opentdb-counts-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionOpenTdbCountsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'opentdb-counts', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.categoryId}:${x.totalQuestions}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenTdbCountsCatalogCard };

// 意义引擎第一百三十三门 PoetryDB 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2j9-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=129 为 authors 数组长度口径，样本前三条非全部诗人明细；
// 机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫机构核查）；
// 许可 unchecked 恒 pending，商用不假设；样本只收 authorName。
import {
  validatePoetryDbAuthorsCatalogCard,
  type PoetryDbAuthorsCatalogCard,
} from './poetrydb-authors-catalog-card';
import {
  POETRYDB_AUTHORS_ENDPOINT,
  type PoetryDbAuthorEntry,
} from './poetrydb-authors-catalog-draft';
export type PoetryDbAuthorsSendJudgeState = 'pending' | 'ready';
export type PoetryDbAuthorsDimState = 'pass' | 'pending' | 'fail';
export interface PoetryDbAuthorsBaweiDim { dim: string; state: PoetryDbAuthorsDimState; evidence: string; missing: string | null; }
export interface PoetryDbAuthorsBaweiInitialVerdict {
  source: 'poetrydb-authors'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PoetryDbAuthorsBaweiDim[]; verdict: PoetryDbAuthorsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PoetryDbAuthorsSendJudgePack {
  kind: 'poetrydb-authors-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'poetrydb-authors'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PoetryDbAuthorEntry[]; baweiInitial: PoetryDbAuthorsBaweiInitialVerdict;
}
export function transitionPoetryDbAuthorsSendJudge(
  from: PoetryDbAuthorsSendJudgeState, to: PoetryDbAuthorsSendJudgeState,
): PoetryDbAuthorsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`poetrydb-authors sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePoetryDbAuthorsBaweiInitial(
  card: PoetryDbAuthorsCatalogCard,
): PoetryDbAuthorsBaweiInitialVerdict {
  const c = validatePoetryDbAuthorsCatalogCard(card);
  const e = c.entries;
  const dims: PoetryDbAuthorsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 poetrydb.org/author,运营机构归属未核,不拿域名垫数',
      missing: '待补:PoetryDB 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === POETRYDB_AUTHORS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=129(authors 数组长度口径,样本前三条非全部诗人明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:PoetryDB 诗人目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PoetryDB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://poetrydb.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.authorName.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.authorName).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 PoetryDB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'poetrydb-authors', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPoetryDbAuthorsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PoetryDbAuthorsSendJudgePack {
  const c = validatePoetryDbAuthorsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('poetrydb-authors catalog sha256 mismatch');
  }
  const baweiInitial = judgePoetryDbAuthorsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`poetrydb-authors bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'poetrydb-authors-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionPoetryDbAuthorsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'poetrydb-authors', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.authorName) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PoetryDbAuthorsCatalogCard };

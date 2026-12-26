// 意义引擎第一百八十六门 mempool.space 矿池 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m46-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给矿池总数字段 totalResults=null 不垫数，本次实查返回 15 个矿池
// (blockCount=883 为一周区块数口径、非矿池总数)、样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 link/blockCount/avgMatchRate/avgFeeDelta 明细。
import {
  validateMempoolMiningPoolsCatalogCard,
  type MempoolMiningPoolsCatalogCard,
} from './mempool-mining-pools-catalog-card';
import {
  MEMPOOL_MINING_POOLS_ENDPOINT,
  type MempoolMiningPoolsEntry,
} from './mempool-mining-pools-catalog-draft';
export type MempoolMiningPoolsSendJudgeState = 'pending' | 'ready';
export type MempoolMiningPoolsDimState = 'pass' | 'pending' | 'fail';
export interface MempoolMiningPoolsBaweiDim { dim: string; state: MempoolMiningPoolsDimState; evidence: string; missing: string | null; }
export interface MempoolMiningPoolsBaweiInitialVerdict {
  source: 'mempool-mining-pools'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MempoolMiningPoolsBaweiDim[]; verdict: MempoolMiningPoolsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MempoolMiningPoolsSendJudgePack {
  kind: 'mempool-mining-pools-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'mempool-mining-pools'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MempoolMiningPoolsEntry[]; baweiInitial: MempoolMiningPoolsBaweiInitialVerdict;
}
export function transitionMempoolMiningPoolsSendJudge(
  from: MempoolMiningPoolsSendJudgeState, to: MempoolMiningPoolsSendJudgeState,
): MempoolMiningPoolsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`mempool-mining-pools sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMempoolMiningPoolsBaweiInitial(
  card: MempoolMiningPoolsCatalogCard,
): MempoolMiningPoolsBaweiInitialVerdict {
  const c = validateMempoolMiningPoolsCatalogCard(card);
  const e = c.entries;
  const dims: MempoolMiningPoolsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 mempool.space 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:mempool.space 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === MEMPOOL_MINING_POOLS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给矿池总数字段不垫数,本次实查返回 15 个矿池、blockCount=883 为一周区块数口径非矿池总数、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,mempool.space 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:mempool.space 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'mempool.space官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://mempool.space/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0 && x.slug.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}|${x.slug}|${x.rank}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 mempool.space 矿池原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'mempool-mining-pools', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMempoolMiningPoolsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MempoolMiningPoolsSendJudgePack {
  const c = validateMempoolMiningPoolsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('mempool-mining-pools catalog sha256 mismatch');
  }
  const baweiInitial = judgeMempoolMiningPoolsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`mempool-mining-pools bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'mempool-mining-pools-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionMempoolMiningPoolsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'mempool-mining-pools', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.slug) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MempoolMiningPoolsCatalogCard };

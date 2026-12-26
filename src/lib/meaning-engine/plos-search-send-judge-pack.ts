// 意义引擎第八十六门 PLOS 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2c7-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=2672 为 response.numFound title:climate 查询口径，样本为
// 第一页三条，非全部 PLOS 文章明细；机构归属未核诚实 pending 不垫数
// （不拿 endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收作者与摘要。
import {
  validatePlosCatalogCard,
  type PlosCatalogCard,
} from './plos-search-catalog-card';
import {
  PLOS_SEARCH_ENDPOINT,
  type PlosSearchEntry,
} from './plos-search-catalog-draft';
export type PlosSendJudgeState = 'pending' | 'ready';
export type PlosDimState = 'pass' | 'pending' | 'fail';
export interface PlosBaweiDim { dim: string; state: PlosDimState; evidence: string; missing: string | null; }
export interface PlosBaweiInitialVerdict {
  source: 'plos-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PlosBaweiDim[]; verdict: PlosDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PlosSendJudgePack {
  kind: 'plos-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'plos-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PlosSearchEntry[]; baweiInitial: PlosBaweiInitialVerdict;
}
export function transitionPlosSendJudge(
  from: PlosSendJudgeState, to: PlosSendJudgeState,
): PlosSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`plos sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePlosBaweiInitial(
  card: PlosCatalogCard,
): PlosBaweiInitialVerdict {
  const c = validatePlosCatalogCard(card);
  const e = c.entries;
  const dims: PlosBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.plos.org 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:PLOS 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === PLOS_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(response.numFound title:climate 查询口径,样本第一页三条非全部 PLOS 文章明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:PLOS 检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PLOS官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.plos.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^10\.1371\/[A-Za-z0-9.]+$/.test(x.doi)
        && x.title.length > 0 && x.journal.length > 0 && x.articleType.length > 0
        && !Number.isNaN(Date.parse(x.publicationDate))
        && !('authors' in x) && !('abstract' in x)) ? 'pass' : 'fail',
      evidence: `dois=${e.map(x => x.doi).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 PLOS 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'plos-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPlosSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PlosSendJudgePack {
  const c = validatePlosCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('plos catalog sha256 mismatch');
  }
  const baweiInitial = judgePlosBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`plos bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'plos-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionPlosSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'plos-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.doi) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PlosCatalogCard };

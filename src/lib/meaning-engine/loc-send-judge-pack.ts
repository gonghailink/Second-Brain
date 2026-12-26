// 意义引擎第十五门 Library of Congress 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2v-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=108051 查询命中口径不冒充全馆藏；许可/机构归属未核恒 pending，商用不假设。
import {
  validateLocCatalogCard,
  type LocCatalogCard,
} from './loc-catalog-card';
import {
  LOC_ENDPOINT,
  type LocEntry,
} from './loc-catalog-draft';
export type LocSendJudgeState = 'pending' | 'ready';
export type LocDimState = 'pass' | 'pending' | 'fail';
export interface LocBaweiDim { dim: string; state: LocDimState; evidence: string; missing: string | null; }
export interface LocBaweiInitialVerdict {
  source: 'loc-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: LocBaweiDim[]; verdict: LocDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface LocSendJudgePack {
  kind: 'loc-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'loc-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryIds: string[]; };
  entries: LocEntry[]; baweiInitial: LocBaweiInitialVerdict;
}
export function transitionLocSendJudge(
  from: LocSendJudgeState, to: LocSendJudgeState,
): LocSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`loc sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeLocBaweiInitial(
  card: LocCatalogCard,
): LocBaweiInitialVerdict {
  const c = validateLocCatalogCard(card);
  const e = c.entries;
  const dims: LocBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) && e.every(x => x.date === null || /^\d{4}/.test(x.date)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} dates=${e.map(x => x.date ?? 'null').join(',')}`, missing: null },
    { dim: '机构归属', state: 'pending', evidence: '样本条目无出版/沉积机构字段,不拿 loc.gov 托管域名垫数',
      missing: '待补:逐条真读馆藏记录核出版机构/责任者' },
    { dim: '可复现', state: c.endpoint === LOC_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(${c.totalResultsScope})`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:LOC 数据/馆藏元数据许可与再分发口径核查(涉付费停报掌舵人)' },
    { dim: '国会图书馆官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.loc.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /artificial intelligence/i.test(x.title)) ? 'pass' : 'fail',
      evidence: `titles=${e.map(x => x.title).join(' | ')} formats=${e.map(x => x.originalFormat.join('+')).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读馆藏记录',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'loc-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildLocSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): LocSendJudgePack {
  const c = validateLocCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('loc catalog sha256 mismatch');
  }
  const baweiInitial = judgeLocBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`loc bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'loc-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionLocSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'loc-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryIds: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x, originalFormat: [...x.originalFormat] })), baweiInitial };
}
export type { LocCatalogCard };

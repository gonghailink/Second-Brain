// 意义引擎第一百六十一门 EOL 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m17-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口明示 totalResults=155 查询命中口径、非 EOL 全集，样本前三条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 link/content 摘要。
import {
  validateEolCatalogCard,
  type EolCatalogCard,
} from './eol-search-catalog-card';
import {
  EOL_ENDPOINT,
  type EolEntry,
} from './eol-search-catalog-draft';
export type EolSendJudgeState = 'pending' | 'ready';
export type EolDimState = 'pass' | 'pending' | 'fail';
export interface EolBaweiDim { dim: string; state: EolDimState; evidence: string; missing: string | null; }
export interface EolBaweiInitialVerdict {
  source: 'eol-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EolBaweiDim[]; verdict: EolDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EolSendJudgePack {
  kind: 'eol-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'eol-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: 155; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EolEntry[]; baweiInitial: EolBaweiInitialVerdict;
}
export function transitionEolSendJudge(
  from: EolSendJudgeState, to: EolSendJudgeState,
): EolSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`eol-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEolBaweiInitial(
  card: EolCatalogCard,
): EolBaweiInitialVerdict {
  const c = validateEolCatalogCard(card);
  const e = c.entries;
  const dims: EolBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 eol.org 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:EOL 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === EOL_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=155(查询 Panthera leo 命中口径,非 EOL 全集,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,分类搜索数据许可/再分发口径未核,不作商用假设',
      missing: '待补:EOL 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'EOL官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://eol.org/api/search/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.id)
        && x.title.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.title}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 EOL 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'eol-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEolSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EolSendJudgePack {
  const c = validateEolCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('eol-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeEolBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`eol-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'eol-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionEolSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'eol-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 155, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.title}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EolCatalogCard };

// 意义引擎第八十五门 Packagist 包搜索目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6e0-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=42 为 total q=climate 查询口径，样本为第一页三条，
// 非全部包明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设。
import {
  validatePackagistSearchCatalogCard,
  type PackagistSearchCatalogCard,
} from './packagist-search-catalog-card';
import {
  PACKAGIST_SEARCH_ENDPOINT,
  type PackagistSearchEntry,
} from './packagist-search-catalog-draft';
export type PackagistSearchSendJudgeState = 'pending' | 'ready';
export type PackagistSearchDimState = 'pass' | 'pending' | 'fail';
export interface PackagistSearchBaweiDim { dim: string; state: PackagistSearchDimState; evidence: string; missing: string | null; }
export interface PackagistSearchBaweiInitialVerdict {
  source: 'packagist-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PackagistSearchBaweiDim[]; verdict: PackagistSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PackagistSearchSendJudgePack {
  kind: 'packagist-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'packagist-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PackagistSearchEntry[]; baweiInitial: PackagistSearchBaweiInitialVerdict;
}
export function transitionPackagistSearchSendJudge(
  from: PackagistSearchSendJudgeState, to: PackagistSearchSendJudgeState,
): PackagistSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`packagist-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePackagistSearchBaweiInitial(
  card: PackagistSearchCatalogCard,
): PackagistSearchBaweiInitialVerdict {
  const c = validatePackagistSearchCatalogCard(card);
  const e = c.entries;
  const dims: PackagistSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 packagist.org 官方 search.json API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Packagist 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === PACKAGIST_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(total q=climate 查询口径,样本第一页三条非全部包明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 JSON,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:Packagist 包搜索数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Packagist官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://packagist.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9][a-z0-9_.-]*\/[a-z0-9][a-z0-9_.-]*$/.test(x.name)
        && Number.isInteger(x.downloads) && x.downloads >= 0
        && Number.isInteger(x.favers) && x.favers >= 0) ? 'pass' : 'fail',
      evidence: `names=${e.map(x => x.name).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Packagist 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'packagist-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPackagistSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PackagistSearchSendJudgePack {
  const c = validatePackagistSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('packagist-search catalog sha256 mismatch');
  }
  const baweiInitial = judgePackagistSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`packagist-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'packagist-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionPackagistSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'packagist-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PackagistSearchCatalogCard };

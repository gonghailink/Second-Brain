// 意义引擎第一百七十五门 HGNC 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s3k37-1225)
// 只打包待送载荷:route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口明示 numFound=5,明标 symbol=BRCA* 检索口径、非 HGNC 全集,
// 样本前三非全部明细;机构归属未核诚实 pending 不垫数;许可 unchecked
// 恒 pending,商用不假设;样本不收基因全名/位点/别名/外部 ID。
import {
  validateHgncSymbolSearchCatalogCard,
  type HgncSymbolSearchCatalogCard,
} from './hgnc-symbol-search-catalog-card';
import {
  HGNC_SYMBOL_SEARCH_ENDPOINT,
  type HgncSymbolEntry,
} from './hgnc-symbol-search-catalog-draft';
export type HgncSymbolSearchSendJudgeState = 'pending' | 'ready';
export type HgncSymbolSearchDimState = 'pass' | 'pending' | 'fail';
export interface HgncSymbolSearchBaweiDim { dim: string; state: HgncSymbolSearchDimState; evidence: string; missing: string | null; }
export interface HgncSymbolSearchBaweiInitialVerdict {
  source: 'hgnc-symbol-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: HgncSymbolSearchBaweiDim[]; verdict: HgncSymbolSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface HgncSymbolSearchSendJudgePack {
  kind: 'hgnc-symbol-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'hgnc-symbol-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: HgncSymbolEntry[]; baweiInitial: HgncSymbolSearchBaweiInitialVerdict;
}
export function transitionHgncSymbolSearchSendJudge(
  from: HgncSymbolSearchSendJudgeState, to: HgncSymbolSearchSendJudgeState,
): HgncSymbolSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`hgnc-symbol-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeHgncSymbolSearchBaweiInitial(
  card: HgncSymbolSearchCatalogCard,
): HgncSymbolSearchBaweiInitialVerdict {
  const c = validateHgncSymbolSearchCatalogCard(card);
  const e = c.entries;
  const dims: HgncSymbolSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 rest.genenames.org 官方 REST,运营机构归属未核,不拿域名垫数',
      missing: '待补:HGNC(HUGO Gene Nomenclature Committee)运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === HGNC_SYMBOL_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(BRCA* 检索口径、非 HGNC 全集,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 REST,HGNC 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:HGNC 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'HGNC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://rest.genenames.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.symbol.length > 0
        && /^HGNC:\d+$/.test(x.hgncId) && typeof x.score === 'number') ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.symbol}:${x.hgncId}:${x.score}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 HGNC 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'hgnc-symbol-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildHgncSymbolSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): HgncSymbolSearchSendJudgePack {
  const c = validateHgncSymbolSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('hgnc-symbol-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeHgncSymbolSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`hgnc-symbol-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'hgnc-symbol-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionHgncSymbolSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'hgnc-symbol-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 5, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.symbol}:${x.hgncId}:${x.score}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { HgncSymbolSearchCatalogCard };

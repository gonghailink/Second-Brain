// 意义引擎第一百七十八门 Met 博物馆馆藏检索目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m37-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=179 明标 q=sunflowers 检索口径、非馆藏全集，
// 样本前三 objectID 非全部明细；机构归属未核诚实 pending
// 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收作品明细。
import {
  validateMetmuseumCollectionSearchCatalogCard,
  type MetmuseumCollectionSearchCatalogCard,
} from './metmuseum-collection-search-catalog-card';
import {
  METMUSEUM_COLLECTION_SEARCH_ENDPOINT,
  type MetmuseumCollectionSearchEntry,
} from './metmuseum-collection-search-catalog-draft';
export type MetmuseumCollectionSearchSendJudgeState = 'pending' | 'ready';
export type MetmuseumCollectionSearchDimState = 'pass' | 'pending' | 'fail';
export interface MetmuseumCollectionSearchBaweiDim { dim: string; state: MetmuseumCollectionSearchDimState; evidence: string; missing: string | null; }
export interface MetmuseumCollectionSearchBaweiInitialVerdict {
  source: 'metmuseum-collection-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MetmuseumCollectionSearchBaweiDim[]; verdict: MetmuseumCollectionSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MetmuseumCollectionSearchSendJudgePack {
  kind: 'metmuseum-collection-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'metmuseum-collection-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: 179; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MetmuseumCollectionSearchEntry[]; baweiInitial: MetmuseumCollectionSearchBaweiInitialVerdict;
}
export function transitionMetmuseumCollectionSearchSendJudge(
  from: MetmuseumCollectionSearchSendJudgeState, to: MetmuseumCollectionSearchSendJudgeState,
): MetmuseumCollectionSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`metmuseum-collection-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMetmuseumCollectionSearchBaweiInitial(
  card: MetmuseumCollectionSearchCatalogCard,
): MetmuseumCollectionSearchBaweiInitialVerdict {
  const c = validateMetmuseumCollectionSearchCatalogCard(card);
  const e = c.entries;
  const dims: MetmuseumCollectionSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 collectionapi.metmuseum.org Met Open Access 官方 collection API,运营机构归属未核,不拿域名垫数',
      missing: '待补:The Metropolitan Museum of Art 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === METMUSEUM_COLLECTION_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=179(q=sunflowers 检索口径、非馆藏全集,样本前三 objectID 非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,Met Open Access 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Met Open Access 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Met官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://collectionapi.metmuseum.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.objectId) && x.objectId > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.objectId}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Met 馆藏检索原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'metmuseum-collection-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMetmuseumCollectionSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MetmuseumCollectionSearchSendJudgePack {
  const c = validateMetmuseumCollectionSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('metmuseum-collection-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeMetmuseumCollectionSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`metmuseum-collection-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'metmuseum-collection-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionMetmuseumCollectionSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'metmuseum-collection-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 179, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.objectId}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MetmuseumCollectionSearchCatalogCard };

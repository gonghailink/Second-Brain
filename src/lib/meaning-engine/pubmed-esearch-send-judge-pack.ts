// 意义引擎第七十八门 PubMed 文献检索目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1d2-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=396325 为 term=climate 查询口径，样本第一页三条 PMID，
// 非全部文献明细；机构归属未核诚实 pending（不拿域名垫数）；许可未核
// 恒 pending，商用不假设；样本只收 pmid。
import { validatePubmedEsearchCatalogCard, type PubmedEsearchCatalogCard } from './pubmed-esearch-catalog-card';
import { PUBMED_ESEARCH_ENDPOINT, type PubmedEsearchEntry } from './pubmed-esearch-catalog-draft';
export type PubmedEsearchSendJudgeState = 'pending' | 'ready';
export type PubmedEsearchDimState = 'pass' | 'pending' | 'fail';
export interface PubmedEsearchBaweiDim { dim: string; state: PubmedEsearchDimState; evidence: string; missing: string | null; }
export interface PubmedEsearchBaweiInitialVerdict {
  source: 'pubmed-esearch'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PubmedEsearchBaweiDim[]; verdict: PubmedEsearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PubmedEsearchSendJudgePack {
  kind: 'pubmed-esearch-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'pubmed-esearch'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PubmedEsearchEntry[]; baweiInitial: PubmedEsearchBaweiInitialVerdict;
}
export function transitionPubmedEsearchSendJudge(from: PubmedEsearchSendJudgeState, to: PubmedEsearchSendJudgeState): PubmedEsearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`pubmed-esearch sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePubmedEsearchBaweiInitial(card: PubmedEsearchCatalogCard): PubmedEsearchBaweiInitialVerdict {
  const c = validatePubmedEsearchCatalogCard(card);
  const e = c.entries;
  const dims: PubmedEsearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 eutils.ncbi.nlm.nih.gov 官方 E-utilities,运营机构归属未核,不拿域名垫数',
      missing: '待补:PubMed/NCBI 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === PUBMED_ESEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(term=climate 查询口径,样本第一页三条非全部文献明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,文献记录再分发/商用许可未核,不冒充商用可',
      missing: '待补:PubMed 记录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PubMed官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://eutils.ncbi.nlm.nih.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9]+$/.test(x.pmid) && !('title' in x)) ? 'pass' : 'fail',
      evidence: `pmids=${e.map(x => x.pmid).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 PubMed 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'pubmed-esearch', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPubmedEsearchSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): PubmedEsearchSendJudgePack {
  const c = validatePubmedEsearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('pubmed-esearch catalog sha256 mismatch');
  const baweiInitial = judgePubmedEsearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`pubmed-esearch bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'pubmed-esearch-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionPubmedEsearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'pubmed-esearch', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.pmid) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PubmedEsearchCatalogCard };

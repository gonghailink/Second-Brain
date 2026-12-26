// 意义引擎第八十二门 CMS Provider Data 数据集目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1d6-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=239 为 metastore dataset items 数组长度 provider-data 目录
// 口径，样本为前三条，非全部数据集明细；机构归属未核诚实 pending
// （不拿域名垫数）；许可未核恒 pending，商用不假设；样本只收
// identifier/title/modified/accessLevel。
import { validateCmsProviderDatasetsCatalogCard, type CmsProviderDatasetsCatalogCard } from './cms-provider-datasets-catalog-card';
import { CMS_PROVIDER_DATASETS_ENDPOINT, type CmsProviderDatasetEntry } from './cms-provider-datasets-catalog-draft';
export type CmsProviderDatasetsSendJudgeState = 'pending' | 'ready';
export type CmsProviderDatasetsDimState = 'pass' | 'pending' | 'fail';
export interface CmsProviderDatasetsBaweiDim { dim: string; state: CmsProviderDatasetsDimState; evidence: string; missing: string | null; }
export interface CmsProviderDatasetsBaweiInitialVerdict {
  source: 'cms-provider-datasets'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CmsProviderDatasetsBaweiDim[]; verdict: CmsProviderDatasetsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CmsProviderDatasetsSendJudgePack {
  kind: 'cms-provider-datasets-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'cms-provider-datasets'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CmsProviderDatasetEntry[]; baweiInitial: CmsProviderDatasetsBaweiInitialVerdict;
}
export function transitionCmsProviderDatasetsSendJudge(from: CmsProviderDatasetsSendJudgeState, to: CmsProviderDatasetsSendJudgeState): CmsProviderDatasetsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`cms-provider-datasets sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCmsProviderDatasetsBaweiInitial(card: CmsProviderDatasetsCatalogCard): CmsProviderDatasetsBaweiInitialVerdict {
  const c = validateCmsProviderDatasetsCatalogCard(card);
  const e = c.entries;
  const dims: CmsProviderDatasetsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 data.cms.gov 官方 metastore API,运营机构归属未核,不拿域名垫数',
      missing: '待补:CMS Provider Data 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CMS_PROVIDER_DATASETS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(provider-data 目录口径,样本前三条非全部数据集明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,数据集目录记录再分发/商用许可未核,不冒充商用可',
      missing: '待补:CMS Provider Data 目录记录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'CMS官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.cms.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9]{4}-[a-z0-9]{4}$/.test(x.identifier) && !!x.title && !('contactPoint' in x)) ? 'pass' : 'fail',
      evidence: `identifiers=${e.map(x => x.identifier).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 CMS 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'cms-provider-datasets', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCmsProviderDatasetsSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): CmsProviderDatasetsSendJudgePack {
  const c = validateCmsProviderDatasetsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('cms-provider-datasets catalog sha256 mismatch');
  const baweiInitial = judgeCmsProviderDatasetsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`cms-provider-datasets bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'cms-provider-datasets-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCmsProviderDatasetsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'cms-provider-datasets', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.identifier) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CmsProviderDatasetsCatalogCard };

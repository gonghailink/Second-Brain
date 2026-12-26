// 意义引擎第一百二十六门 bioRxiv 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1j1-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=1016 为 messages.total 口径（区间全部版本计数，非全部明细），
// 样本为 collection 前三条；机构归属未核诚实 pending 不垫数（不拿 endpoint
// 域名垫机构核查）；许可 unchecked 恒 pending，逐篇许可码不一、商用不假设；
// 样本只收 doi/title/date/category/version/licenseCode，不收作者明细。
import {
  validateBiorxivPreprintsCatalogCard,
  type BiorxivPreprintsCatalogCard,
} from './biorxiv-preprints-catalog-card';
import {
  BIORXIV_PREPRINTS_ENDPOINT,
  type BiorxivPreprintEntry,
} from './biorxiv-preprints-catalog-draft';
export type BiorxivPreprintsSendJudgeState = 'pending' | 'ready';
export type BiorxivPreprintsDimState = 'pass' | 'pending' | 'fail';
export interface BiorxivPreprintsBaweiDim { dim: string; state: BiorxivPreprintsDimState; evidence: string; missing: string | null; }
export interface BiorxivPreprintsBaweiInitialVerdict {
  source: 'biorxiv-preprints'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: BiorxivPreprintsBaweiDim[]; verdict: BiorxivPreprintsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface BiorxivPreprintsSendJudgePack {
  kind: 'biorxiv-preprints-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'biorxiv-preprints'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: BiorxivPreprintEntry[]; baweiInitial: BiorxivPreprintsBaweiInitialVerdict;
}
export function transitionBiorxivPreprintsSendJudge(
  from: BiorxivPreprintsSendJudgeState, to: BiorxivPreprintsSendJudgeState,
): BiorxivPreprintsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`biorxiv-preprints sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeBiorxivPreprintsBaweiInitial(
  card: BiorxivPreprintsCatalogCard,
): BiorxivPreprintsBaweiInitialVerdict {
  const c = validateBiorxivPreprintsCatalogCard(card);
  const e = c.entries;
  const dims: BiorxivPreprintsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.biorxiv.org details,运营机构归属未核,不拿域名垫数',
      missing: '待补:bioRxiv 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === BIORXIV_PREPRINTS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(messages.total 区间全部版本口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;逐篇许可码不一(cc_by/cc_by_nc/cc_no),整体许可/再分发口径未核,不作商用假设',
      missing: '待补:bioRxiv 预印本目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'bioRxiv官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.biorxiv.org/details/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^10\.\d{4,9}\/\S+$/.test(x.doi)
        && x.title.length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(x.date)
        && x.category.length > 0 && x.version > 0 && x.licenseCode.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.doi}:${x.licenseCode}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 bioRxiv 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'biorxiv-preprints', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildBiorxivPreprintsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): BiorxivPreprintsSendJudgePack {
  const c = validateBiorxivPreprintsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('biorxiv-preprints catalog sha256 mismatch');
  }
  const baweiInitial = judgeBiorxivPreprintsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`biorxiv-preprints bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'biorxiv-preprints-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionBiorxivPreprintsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'biorxiv-preprints', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.doi}:${x.licenseCode}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { BiorxivPreprintsCatalogCard };

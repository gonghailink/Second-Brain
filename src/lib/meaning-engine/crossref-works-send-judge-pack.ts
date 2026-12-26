// 意义引擎第一百三十八门 Crossref 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1k4-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=190313637 保留接口给数并明标 message.total-results 口径，
// 样本前三条非全部作品明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 abstract/author 明细。
import {
  validateCrossrefWorksCatalogCard,
  type CrossrefWorksCatalogCard,
} from './crossref-works-catalog-card';
import {
  CROSSREF_ENDPOINT,
  type CrossrefEntry,
} from './crossref-works-catalog-draft';
export type CrossrefWorksSendJudgeState = 'pending' | 'ready';
export type CrossrefWorksDimState = 'pass' | 'pending' | 'fail';
export interface CrossrefWorksBaweiDim { dim: string; state: CrossrefWorksDimState; evidence: string; missing: string | null; }
export interface CrossrefWorksBaweiInitialVerdict {
  source: 'crossref-works'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CrossrefWorksBaweiDim[]; verdict: CrossrefWorksDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CrossrefWorksSendJudgePack {
  kind: 'crossref-works-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'crossref-works'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CrossrefEntry[]; baweiInitial: CrossrefWorksBaweiInitialVerdict;
}
export function transitionCrossrefWorksSendJudge(
  from: CrossrefWorksSendJudgeState, to: CrossrefWorksSendJudgeState,
): CrossrefWorksSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`crossref-works sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCrossrefWorksBaweiInitial(
  card: CrossrefWorksCatalogCard,
): CrossrefWorksBaweiInitialVerdict {
  const c = validateCrossrefWorksCatalogCard(card);
  const e = c.entries;
  const dims: CrossrefWorksBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.crossref.org 官方 REST API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Crossref 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CROSSREF_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(接口给数,message.total-results 作品列表口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Crossref 元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Crossref官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.crossref.org/works') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^10\.\d{4,9}\/\S+$/.test(x.doi)
        && x.title.length > 0 && x.publisher.length > 0 && x.type.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.doi}:${x.type}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Crossref 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'crossref-works', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCrossrefWorksSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CrossrefWorksSendJudgePack {
  const c = validateCrossrefWorksCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('crossref-works catalog sha256 mismatch');
  }
  const baweiInitial = judgeCrossrefWorksBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`crossref-works bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'crossref-works-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionCrossrefWorksSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'crossref-works', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.doi}:${x.type}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CrossrefWorksCatalogCard };

// 意义引擎第一百六十六门 RxTerms 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s3k25-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口明示 total=15，明标 terms=aspirin 查询口径、非 RxTerms 全集，
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；许可
// unchecked 恒 pending，商用不假设；样本不收代码/剂型明细/处方信息。
import {
  validateClinicalTablesRxTermsCatalogCard,
  type ClinicalTablesRxTermsCatalogCard,
} from './clinicaltables-rxterms-catalog-card';
import {
  CLINICALTABLES_RXTERMS_ENDPOINT,
  type ClinicalTablesRxTermsEntry,
} from './clinicaltables-rxterms-catalog-draft';
export type ClinicalTablesRxTermsSendJudgeState = 'pending' | 'ready';
export type ClinicalTablesRxTermsDimState = 'pass' | 'pending' | 'fail';
export interface ClinicalTablesRxTermsBaweiDim { dim: string; state: ClinicalTablesRxTermsDimState; evidence: string; missing: string | null; }
export interface ClinicalTablesRxTermsBaweiInitialVerdict {
  source: 'clinicaltables-rxterms'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ClinicalTablesRxTermsBaweiDim[]; verdict: ClinicalTablesRxTermsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ClinicalTablesRxTermsSendJudgePack {
  kind: 'clinicaltables-rxterms-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'clinicaltables-rxterms'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ClinicalTablesRxTermsEntry[]; baweiInitial: ClinicalTablesRxTermsBaweiInitialVerdict;
}
export function transitionClinicalTablesRxTermsSendJudge(
  from: ClinicalTablesRxTermsSendJudgeState, to: ClinicalTablesRxTermsSendJudgeState,
): ClinicalTablesRxTermsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`clinicaltables-rxterms sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeClinicalTablesRxTermsBaweiInitial(
  card: ClinicalTablesRxTermsCatalogCard,
): ClinicalTablesRxTermsBaweiInitialVerdict {
  const c = validateClinicalTablesRxTermsCatalogCard(card);
  const e = c.entries;
  const dims: ClinicalTablesRxTermsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 clinicaltables.nlm.nih.gov 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:NLM Clinical Tables 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CLINICALTABLES_RXTERMS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=15(terms=aspirin 查询口径、非 RxTerms 全集,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,RxTerms 药名数据许可/再分发口径未核,不作商用假设',
      missing: '待补:NLM RxTerms 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NLM官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://clinicaltables.nlm.nih.gov/api/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.name).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 RxTerms 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'clinicaltables-rxterms', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildClinicalTablesRxTermsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ClinicalTablesRxTermsSendJudgePack {
  const c = validateClinicalTablesRxTermsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('clinicaltables-rxterms catalog sha256 mismatch');
  }
  const baweiInitial = judgeClinicalTablesRxTermsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`clinicaltables-rxterms bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'clinicaltables-rxterms-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionClinicalTablesRxTermsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'clinicaltables-rxterms', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 15, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ClinicalTablesRxTermsCatalogCard };

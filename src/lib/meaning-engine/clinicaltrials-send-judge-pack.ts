// 意义引擎第十二门 ClinicalTrials.gov 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2r-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=617293 为 countTotal=true 全库登记总数；许可未核恒 pending，商用不假设。
import {
  validateClinicalTrialsCatalogCard,
  type ClinicalTrialsCatalogCard,
} from './clinicaltrials-catalog-card';
import {
  CLINICALTRIALS_ENDPOINT,
  type ClinicalTrialEntry,
} from './clinicaltrials-catalog-draft';
export type ClinicalTrialsSendJudgeState = 'pending' | 'ready';
export type ClinicalTrialsDimState = 'pass' | 'pending' | 'fail';
export interface ClinicalTrialsBaweiDim { dim: string; state: ClinicalTrialsDimState; evidence: string; missing: string | null; }
export interface ClinicalTrialsBaweiInitialVerdict {
  source: 'clinicaltrials-gov-studies'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ClinicalTrialsBaweiDim[]; verdict: ClinicalTrialsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ClinicalTrialsSendJudgePack {
  kind: 'clinicaltrials-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'clinicaltrials-gov-studies'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; sampleCount: number; nctIds: string[]; };
  entries: ClinicalTrialEntry[]; baweiInitial: ClinicalTrialsBaweiInitialVerdict;
}
export function transitionClinicalTrialsSendJudge(
  from: ClinicalTrialsSendJudgeState, to: ClinicalTrialsSendJudgeState,
): ClinicalTrialsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`clinicaltrials sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeClinicalTrialsBaweiInitial(
  card: ClinicalTrialsCatalogCard,
): ClinicalTrialsBaweiInitialVerdict {
  const c = validateClinicalTrialsCatalogCard(card);
  const e = c.entries;
  const dims: ClinicalTrialsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every((x, i) => i === 0 || x.lastUpdatePostDate <= e[i - 1].lastUpdatePostDate) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} lastUpdatePostDates=${e.map(x => x.lastUpdatePostDate).join(',')}`, missing: null },
    { dim: '机构归属', state: e.every(x => x.leadSponsor !== '') ? 'pass' : 'fail',
      evidence: `leadSponsors=${e.map(x => x.leadSponsor).join(' | ')}`, missing: null },
    { dim: '可复现', state: c.endpoint === CLINICALTRIALS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} totalResults=${c.totalResults}(countTotal=true全库登记总数)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:ClinicalTrials.gov/NLM 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NLM官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://clinicaltrials.gov/api/v2/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^NCT\d{8}$/.test(x.nctId) && x.briefTitle !== '') ? 'pass' : 'fail',
      evidence: `nct=${e.map(x => x.nctId).join(',')} status=${e.map(x => x.overallStatus).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读试验原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'clinicaltrials-gov-studies', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildClinicalTrialsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ClinicalTrialsSendJudgePack {
  const c = validateClinicalTrialsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('clinicaltrials catalog sha256 mismatch');
  }
  const baweiInitial = judgeClinicalTrialsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`clinicaltrials bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'clinicaltrials-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionClinicalTrialsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'clinicaltrials-gov-studies', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, sampleCount: c.sampleCount,
      nctIds: c.entries.map(x => x.nctId) },
    entries: c.entries.map(x => ({ ...x, phases: [...x.phases] })), baweiInitial };
}
export type { ClinicalTrialsCatalogCard };

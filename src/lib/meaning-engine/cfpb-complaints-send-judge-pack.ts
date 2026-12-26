// 意义引擎第六十一门 CFPB 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2br-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=802030 为 hits.total.value search_term=credit card 查询口径，
// 样本为第一页三条，非全部 CFPB 投诉明细；机构归属未核诚实 pending 不垫数
// （不拿 endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收 zip_code 与叙事文本。
import {
  validateCfpbComplaintsCatalogCard,
  type CfpbComplaintsCatalogCard,
} from './cfpb-complaints-catalog-card';
import {
  CFPB_COMPLAINTS_ENDPOINT,
  type CfpbComplaintEntry,
} from './cfpb-complaints-catalog-draft';
export type CfpbSendJudgeState = 'pending' | 'ready';
export type CfpbDimState = 'pass' | 'pending' | 'fail';
export interface CfpbBaweiDim { dim: string; state: CfpbDimState; evidence: string; missing: string | null; }
export interface CfpbBaweiInitialVerdict {
  source: 'cfpb-complaints'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CfpbBaweiDim[]; verdict: CfpbDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CfpbSendJudgePack {
  kind: 'cfpb-complaints-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'cfpb-complaints'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CfpbComplaintEntry[]; baweiInitial: CfpbBaweiInitialVerdict;
}
export function transitionCfpbSendJudge(
  from: CfpbSendJudgeState, to: CfpbSendJudgeState,
): CfpbSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`cfpb-complaints sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCfpbBaweiInitial(
  card: CfpbComplaintsCatalogCard,
): CfpbBaweiInitialVerdict {
  const c = validateCfpbComplaintsCatalogCard(card);
  const e = c.entries;
  const dims: CfpbBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 consumerfinance.gov 官方搜索 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:CFPB 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CFPB_COMPLAINTS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(hits.total.value search_term=credit card 查询口径,样本第一页三条非全部投诉明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙搜索 API,投诉数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:CFPB 投诉数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'CFPB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.consumerfinance.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9]+$/.test(x.complaintId)
        && !!x.product
        && !!x.issue
        && !!x.company
        && !Number.isNaN(Date.parse(x.dateReceived))
        && /^[A-Z]{2}$/.test(x.state)
        && (x.timely === 'Yes' || x.timely === 'No')
        && !('zip_code' in x)
        && !('narrative' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.complaintId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 CFPB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'cfpb-complaints', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCfpbSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CfpbSendJudgePack {
  const c = validateCfpbComplaintsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('cfpb-complaints catalog sha256 mismatch');
  }
  const baweiInitial = judgeCfpbBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`cfpb-complaints bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'cfpb-complaints-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCfpbSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'cfpb-complaints', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.complaintId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CfpbComplaintsCatalogCard };

// 意义引擎第十三门 openFDA 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3s-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=18237 为 meta.results.total 召回记录总数；许可未核恒 pending，商用不假设。
import {
  validateOpenFdaCatalogCard,
  type OpenFdaCatalogCard,
} from './openfda-catalog-card';
import {
  OPENFDA_ENDPOINT,
  type OpenFdaEnforcementEntry,
} from './openfda-catalog-draft';
export type OpenFdaSendJudgeState = 'pending' | 'ready';
export type OpenFdaDimState = 'pass' | 'pending' | 'fail';
export interface OpenFdaBaweiDim { dim: string; state: OpenFdaDimState; evidence: string; missing: string | null; }
export interface OpenFdaBaweiInitialVerdict {
  source: 'openfda-drug-enforcement'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenFdaBaweiDim[]; verdict: OpenFdaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenFdaSendJudgePack {
  kind: 'openfda-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'openfda-drug-enforcement'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; sampleCount: number; recallNumbers: string[]; };
  entries: OpenFdaEnforcementEntry[]; baweiInitial: OpenFdaBaweiInitialVerdict;
}
export function transitionOpenFdaSendJudge(
  from: OpenFdaSendJudgeState, to: OpenFdaSendJudgeState,
): OpenFdaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`openfda sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenFdaBaweiInitial(
  card: OpenFdaCatalogCard,
): OpenFdaBaweiInitialVerdict {
  const c = validateOpenFdaCatalogCard(card);
  const e = c.entries;
  const dims: OpenFdaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every((x, i) => i === 0 || x.reportDate <= e[i - 1].reportDate) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} lastUpdated=${c.lastUpdated} reportDates=${e.map(x => x.reportDate).join(',')}`, missing: null },
    { dim: '机构归属', state: e.every(x => x.recallingFirm !== '') ? 'pass' : 'fail',
      evidence: `recallingFirms=${[...new Set(e.map(x => x.recallingFirm))].join(' | ')} eventIds=${[...new Set(e.map(x => x.eventId))].join(',')}`, missing: null },
    { dim: '可复现', state: c.endpoint === OPENFDA_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} query=${c.query} auth=${c.auth} totalResults=${c.totalResults}(meta.results.total召回记录总数)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,meta 带 license/terms 链接未核,不冒充商用可',
      missing: '待补:openFDA license/terms 再分发/商用口径核查(涉付费停报掌舵人)' },
    { dim: 'FDA官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.fda.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Z]-\d{4}-\d{4}$/.test(x.recallNumber) && x.reasonForRecall !== '') ? 'pass' : 'fail',
      evidence: `recall=${e.map(x => x.recallNumber).join(',')} classification=${e.map(x => x.classification).join(',')} status=${e.map(x => x.status).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读召回原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'openfda-drug-enforcement', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenFdaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenFdaSendJudgePack {
  const c = validateOpenFdaCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('openfda catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenFdaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`openfda bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'openfda-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionOpenFdaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'openfda-drug-enforcement', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, sampleCount: c.sampleCount,
      recallNumbers: c.entries.map(x => x.recallNumber) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenFdaCatalogCard };

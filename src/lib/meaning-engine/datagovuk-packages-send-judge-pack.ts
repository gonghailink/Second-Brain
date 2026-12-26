// 意义引擎第七十二门 data.gov.uk 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3bt-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=5819 为 package_search?q=climate 查询口径，样本为第一页三条，
// 非全部数据集明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名
// 垫机构核查）；许可未核恒 pending，商用不假设；样本不收 creator_user_id 与 notes。
import {
  validateDatagovukCatalogCard,
  type DatagovukCatalogCard,
} from './datagovuk-packages-catalog-card';
import {
  DATAGOVUK_ENDPOINT,
  type DatagovukEntry,
} from './datagovuk-packages-catalog-draft';
export type DatagovukSendJudgeState = 'pending' | 'ready';
export type DatagovukDimState = 'pass' | 'pending' | 'fail';
export interface DatagovukBaweiDim { dim: string; state: DatagovukDimState; evidence: string; missing: string | null; }
export interface DatagovukBaweiInitialVerdict {
  source: 'datagovuk-packages'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DatagovukBaweiDim[]; verdict: DatagovukDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DatagovukSendJudgePack {
  kind: 'datagovuk-packages-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'datagovuk-packages'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DatagovukEntry[]; baweiInitial: DatagovukBaweiInitialVerdict;
}
export function transitionDatagovukSendJudge(
  from: DatagovukSendJudgeState, to: DatagovukSendJudgeState,
): DatagovukSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`datagovuk sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDatagovukBaweiInitial(
  card: DatagovukCatalogCard,
): DatagovukBaweiInitialVerdict {
  const c = validateDatagovukCatalogCard(card);
  const e = c.entries;
  const dims: DatagovukBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 data.gov.uk 官方 CKAN API,运营机构归属未核,不拿域名垫数',
      missing: '待补:data.gov.uk 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DATAGOVUK_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(package_search?q=climate 查询口径,样本第一页三条非全部数据集明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,样本 licenseId 均 null,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:data.gov.uk 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'data.gov.uk官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.gov.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x.id)
        && /^[a-z0-9][a-z0-9_-]*$/.test(x.name)
        && !!x.title
        && !!x.organizationTitle
        && !('creator_user_id' in x)
        && !('notes' in x)) ? 'pass' : 'fail',
      evidence: `names=${e.map(x => x.name).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 data.gov.uk 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'datagovuk-packages', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDatagovukSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DatagovukSendJudgePack {
  const c = validateDatagovukCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('datagovuk catalog sha256 mismatch');
  }
  const baweiInitial = judgeDatagovukBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`datagovuk bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'datagovuk-packages-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionDatagovukSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'datagovuk-packages', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DatagovukCatalogCard };

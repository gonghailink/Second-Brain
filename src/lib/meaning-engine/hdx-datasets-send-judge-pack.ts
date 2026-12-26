// 意义引擎第五十七门 HDX 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1bo-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=2988 为 count、package_search q=climate 查询口径，样本为第一页
// 三条，非全部 HDX 数据集明细；样本 datasetSource 为逐数据集来源、非 HDX
// 运营机构归属，机构归属未核诚实 pending 不垫数；许可逐件不同未核恒 pending，
// 商用不假设；样本不收 creator/maintainer 个人标识与 notes 联系方式。
import {
  validateHdxDatasetsCatalogCard,
  type HdxDatasetsCatalogCard,
} from './hdx-datasets-catalog-card';
import {
  HDX_DATASETS_ENDPOINT,
  type HdxDatasetEntry,
} from './hdx-datasets-catalog-draft';
export type HdxSendJudgeState = 'pending' | 'ready';
export type HdxDimState = 'pass' | 'pending' | 'fail';
export interface HdxBaweiDim { dim: string; state: HdxDimState; evidence: string; missing: string | null; }
export interface HdxBaweiInitialVerdict {
  source: 'hdx-datasets'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: HdxBaweiDim[]; verdict: HdxDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface HdxSendJudgePack {
  kind: 'hdx-datasets-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'hdx-datasets'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: HdxDatasetEntry[]; baweiInitial: HdxBaweiInitialVerdict;
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function transitionHdxSendJudge(
  from: HdxSendJudgeState, to: HdxSendJudgeState,
): HdxSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`hdx-datasets sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeHdxBaweiInitial(
  card: HdxDatasetsCatalogCard,
): HdxBaweiInitialVerdict {
  const c = validateHdxDatasetsCatalogCard(card);
  const e = c.entries;
  const dims: HdxBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本 datasetSource 为逐数据集来源(Facebook/World Bank/3iSolution),非 HDX 运营机构归属字段;不拿 data.humdata.org 托管域名垫数',
      missing: '待补:HDX 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === HDX_DATASETS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(count package_search q=climate 查询口径,样本第一页三条非全部 HDX 数据集明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 CKAN API,样本许可逐件不同(other-pd-nr/cc-by)再分发/商用口径未核,不冒充商用可',
      missing: '待补:HDX 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'HDX官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.humdata.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => UUID_RE.test(x.id)
        && !!x.name && !!x.title && !!x.licenseId
        && Number.isInteger(x.numResources) && x.numResources >= 0
        && !!x.datasetSource
        && !('creator' in x) && !('maintainer' in x) && !('notes' in x)) ? 'pass' : 'fail',
      evidence: `datasetIds=${e.map(x => `${x.id}(${x.name} ${x.licenseId} resources=${x.numResources})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 HDX 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'hdx-datasets', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildHdxSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): HdxSendJudgePack {
  const c = validateHdxDatasetsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('hdx-datasets catalog sha256 mismatch');
  }
  const baweiInitial = judgeHdxBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`hdx-datasets bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'hdx-datasets-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionHdxSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'hdx-datasets', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { HdxDatasetsCatalogCard };

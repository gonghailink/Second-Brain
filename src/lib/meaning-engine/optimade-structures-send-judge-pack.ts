// 意义引擎第二百一十五门 OPTIMADE 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k93-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// meta.data_available=154387 为接口结构总数口径，page_limit=3 是查询量，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 lattice_vectors/cartesian_site_positions/species 明细字段。
import {
  validateOptimadeStructuresCatalogCard,
  type OptimadeStructuresCatalogCard,
} from './optimade-structures-catalog-card';
import {
  OPTIMADE_STRUCTURES_ENDPOINT,
  type OptimadeStructuresEntry,
} from './optimade-structures-catalog-draft';
export type OptimadeStructuresSendJudgeState = 'pending' | 'ready';
export type OptimadeStructuresDimState = 'pass' | 'pending' | 'fail';
export interface OptimadeStructuresBaweiDim { dim: string; state: OptimadeStructuresDimState; evidence: string; missing: string | null; }
export interface OptimadeStructuresBaweiInitialVerdict {
  source: 'optimade-structures'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OptimadeStructuresBaweiDim[]; verdict: OptimadeStructuresDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OptimadeStructuresSendJudgePack {
  kind: 'optimade-structures-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'optimade-structures'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OptimadeStructuresEntry[]; baweiInitial: OptimadeStructuresBaweiInitialVerdict;
}
export function transitionOptimadeStructuresSendJudge(
  from: OptimadeStructuresSendJudgeState, to: OptimadeStructuresSendJudgeState,
): OptimadeStructuresSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`optimade-structures sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOptimadeStructuresBaweiInitial(
  card: OptimadeStructuresCatalogCard,
): OptimadeStructuresBaweiInitialVerdict {
  const c = validateOptimadeStructuresCatalogCard(card);
  const e = c.entries;
  const dims: OptimadeStructuresBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 optimade.materialsproject.org 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Materials Project OPTIMADE API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPTIMADE_STRUCTURES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=154387(meta.data_available接口结构总数口径、page_limit=3查询量、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,Materials Project OPTIMADE 晶体结构目录数据许可与再分发口径未核,不作商用假设',
      missing: '待补:Materials Project OPTIMADE 晶体结构目录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'MaterialsProject官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://optimade.materialsproject.org') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.structureId.length > 0 && x.formulaReduced.length > 0 && x.elements.length === x.nelements) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.structureId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 optimade.materialsproject.org 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'optimade-structures', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOptimadeStructuresSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OptimadeStructuresSendJudgePack {
  const c = validateOptimadeStructuresCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('optimade-structures catalog sha256 mismatch');
  }
  const baweiInitial = judgeOptimadeStructuresBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`optimade-structures bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'optimade-structures-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionOptimadeStructuresSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'optimade-structures', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 154387, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.structureId) },
    entries: c.entries.map(x => ({ ...x, elements: [...x.elements] })), baweiInitial };
}
export type { OptimadeStructuresCatalogCard };

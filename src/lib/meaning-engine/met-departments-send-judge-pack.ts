// 意义引擎第一百三十一门 The Met 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1j5-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=19 为 departments 数组长度口径，样本前三条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本只收 departmentId/displayName。
import {
  validateMetDepartmentsCatalogCard,
  type MetDepartmentsCatalogCard,
} from './met-departments-catalog-card';
import {
  MET_DEPARTMENTS_ENDPOINT,
  type MetDepartmentEntry,
} from './met-departments-catalog-draft';
export type MetDepartmentsSendJudgeState = 'pending' | 'ready';
export type MetDepartmentsDimState = 'pass' | 'pending' | 'fail';
export interface MetDepartmentsBaweiDim { dim: string; state: MetDepartmentsDimState; evidence: string; missing: string | null; }
export interface MetDepartmentsBaweiInitialVerdict {
  source: 'met-departments'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MetDepartmentsBaweiDim[]; verdict: MetDepartmentsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MetDepartmentsSendJudgePack {
  kind: 'met-departments-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'met-departments'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MetDepartmentEntry[]; baweiInitial: MetDepartmentsBaweiInitialVerdict;
}
export function transitionMetDepartmentsSendJudge(
  from: MetDepartmentsSendJudgeState, to: MetDepartmentsSendJudgeState,
): MetDepartmentsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`met-departments sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMetDepartmentsBaweiInitial(
  card: MetDepartmentsCatalogCard,
): MetDepartmentsBaweiInitialVerdict {
  const c = validateMetDepartmentsCatalogCard(card);
  const e = c.entries;
  const dims: MetDepartmentsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 collectionapi.metmuseum.org 公开 departments,运营机构归属未核,不拿域名垫数',
      missing: '待补:The Met 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === MET_DEPARTMENTS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=19(departments array length 口径,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:The Met Collection API 许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'TheMet官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://collectionapi.metmuseum.org/public/collection/v1/departments') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.departmentId > 0 && x.displayName.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.departmentId}:${x.displayName}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 The Met 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'met-departments', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMetDepartmentsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MetDepartmentsSendJudgePack {
  const c = validateMetDepartmentsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('met-departments catalog sha256 mismatch');
  }
  const baweiInitial = judgeMetDepartmentsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`met-departments bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'met-departments-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionMetDepartmentsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'met-departments', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.departmentId}:${x.displayName}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MetDepartmentsCatalogCard };

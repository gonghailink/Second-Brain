// 意义引擎第一百五十六门 PyPI 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k18-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=null 单包接口未给注册表总数不垫数，样本一条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 description/releases/urls 明细与作者邮箱。
import {
  validatePypiCatalogCard,
  type PypiCatalogCard,
} from './pypi-package-catalog-card';
import {
  PYPI_ENDPOINT,
  type PypiEntry,
} from './pypi-package-catalog-draft';
export type PypiSendJudgeState = 'pending' | 'ready';
export type PypiDimState = 'pass' | 'pending' | 'fail';
export interface PypiBaweiDim { dim: string; state: PypiDimState; evidence: string; missing: string | null; }
export interface PypiBaweiInitialVerdict {
  source: 'pypi-package'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PypiBaweiDim[]; verdict: PypiDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PypiSendJudgePack {
  kind: 'pypi-package-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'pypi-package'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PypiEntry[]; baweiInitial: PypiBaweiInitialVerdict;
}
export function transitionPypiSendJudge(
  from: PypiSendJudgeState, to: PypiSendJudgeState,
): PypiSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`pypi-package sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePypiBaweiInitial(
  card: PypiCatalogCard,
): PypiBaweiInitialVerdict {
  const c = validatePypiCatalogCard(card);
  const e = c.entries;
  const dims: PypiBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 pypi.org 官方 JSON API,运营机构归属未核,不拿域名垫数',
      missing: '待补:PyPI 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === PYPI_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(单包接口未给注册表总数不垫数,样本一条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,包元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:PyPI 包元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PyPI官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://pypi.org/pypi/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 1 && e.every(x => x.name.length > 0
        && x.version.length > 0 && x.license.length > 0
        && x.requiresPython.length > 0 && x.summary.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}@${x.version}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 PyPI 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'pypi-package', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPypiSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PypiSendJudgePack {
  const c = validatePypiCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('pypi-package catalog sha256 mismatch');
  }
  const baweiInitial = judgePypiBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`pypi-package bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'pypi-package-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionPypiSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'pypi-package', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.name}@${x.version}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PypiCatalogCard };

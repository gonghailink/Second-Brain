// 意义引擎第七十门 JPL CAD 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1c4-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=31 为 cad.api?limit=3 默认查询窗近距离接近记录口径，样本为
// 前三条，非全部接近明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收轨道不确定度明细。
import {
  validateJplCadCatalogCard,
  type JplCadCatalogCard,
} from './jpl-cad-catalog-card';
import {
  JPL_CAD_ENDPOINT,
  type JplCadEntry,
} from './jpl-cad-catalog-draft';
export type JplCadSendJudgeState = 'pending' | 'ready';
export type JplCadDimState = 'pass' | 'pending' | 'fail';
export interface JplCadBaweiDim { dim: string; state: JplCadDimState; evidence: string; missing: string | null; }
export interface JplCadBaweiInitialVerdict {
  source: 'jpl-cad'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: JplCadBaweiDim[]; verdict: JplCadDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface JplCadSendJudgePack {
  kind: 'jpl-cad-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'jpl-cad'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: JplCadEntry[]; baweiInitial: JplCadBaweiInitialVerdict;
}
export function transitionJplCadSendJudge(
  from: JplCadSendJudgeState, to: JplCadSendJudgeState,
): JplCadSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`jpl-cad sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeJplCadBaweiInitial(
  card: JplCadCatalogCard,
): JplCadBaweiInitialVerdict {
  const c = validateJplCadCatalogCard(card);
  const e = c.entries;
  const dims: JplCadBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 ssd-api.jpl.nasa.gov 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:NASA/JPL SBDB CAD 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === JPL_CAD_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(cad.api?limit=3 默认查询窗口径,样本前三条非全部接近明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:JPL CAD 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'JPL官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://ssd-api.jpl.nasa.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9]{4} [A-Z]{1,2}[0-9]*$/.test(x.designation)
        && !!x.orbitId
        && /^[0-9]{4}-[A-Z][a-z]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}$/.test(x.closeApproachDate)
        && x.distanceAu > 0
        && x.velocityRelKmS > 0
        && !('orbitUncertainty' in x)
        && !('description' in x)) ? 'pass' : 'fail',
      evidence: `designations=${e.map(x => x.designation).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 JPL CAD 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'jpl-cad', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildJplCadSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): JplCadSendJudgePack {
  const c = validateJplCadCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('jpl-cad catalog sha256 mismatch');
  }
  const baweiInitial = judgeJplCadBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`jpl-cad bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'jpl-cad-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionJplCadSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'jpl-cad', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.designation) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { JplCadCatalogCard };

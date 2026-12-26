// 意义引擎第九十四门 Jolpica 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1e8-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=37 为 MRData.total 2026 赛季车手清单口径，样本为清单前三条，
// 非全部 F1 历史车手明细；机构归属未核诚实 pending 不垫数（不拿 endpoint
// 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收姓名/出生日期/url。
import {
  validateJolpicaCatalogCard,
  type JolpicaCatalogCard,
} from './jolpica-f1-drivers-catalog-card';
import {
  JOLPICA_F1_DRIVERS_ENDPOINT,
  type JolpicaF1DriverEntry,
} from './jolpica-f1-drivers-catalog-draft';
export type JolpicaSendJudgeState = 'pending' | 'ready';
export type JolpicaDimState = 'pass' | 'pending' | 'fail';
export interface JolpicaBaweiDim { dim: string; state: JolpicaDimState; evidence: string; missing: string | null; }
export interface JolpicaBaweiInitialVerdict {
  source: 'jolpica-f1-drivers'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: JolpicaBaweiDim[]; verdict: JolpicaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface JolpicaSendJudgePack {
  kind: 'jolpica-f1-drivers-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'jolpica-f1-drivers'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: JolpicaF1DriverEntry[]; baweiInitial: JolpicaBaweiInitialVerdict;
}
export function transitionJolpicaSendJudge(
  from: JolpicaSendJudgeState, to: JolpicaSendJudgeState,
): JolpicaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`jolpica-f1-drivers sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeJolpicaBaweiInitial(
  card: JolpicaCatalogCard,
): JolpicaBaweiInitialVerdict {
  const c = validateJolpicaCatalogCard(card);
  const e = c.entries;
  const dims: JolpicaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.jolpi.ca 官方 Ergast 兼容 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Jolpica 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === JOLPICA_F1_DRIVERS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(MRData.total 2026 赛季车手清单口径,样本清单前三条非全部 F1 历史车手明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Jolpica F1 车手清单许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Jolpica官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.jolpi.ca/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9_]+$/.test(x.driverId)
        && /^[A-Z]{3}$/.test(x.code) && x.nationality.length > 0 && /^\d+$/.test(x.permanentNumber)
        && !('givenName' in x) && !('familyName' in x) && !('dateOfBirth' in x) && !('url' in x)) ? 'pass' : 'fail',
      evidence: `driverIds=${e.map(x => x.driverId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Jolpica 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'jolpica-f1-drivers', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildJolpicaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): JolpicaSendJudgePack {
  const c = validateJolpicaCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('jolpica-f1-drivers catalog sha256 mismatch');
  }
  const baweiInitial = judgeJolpicaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`jolpica-f1-drivers bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'jolpica-f1-drivers-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionJolpicaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'jolpica-f1-drivers', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.driverId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { JolpicaCatalogCard };

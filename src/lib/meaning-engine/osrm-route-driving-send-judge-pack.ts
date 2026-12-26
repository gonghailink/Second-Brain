// 意义引擎第一百八十四门 OSRM 驾车路由目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m45-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段 totalResults=null 不垫数，样本为柏林三点路由
// waypoints 三条(非全球路网全集)；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 hint/geometry/legs 明细。
import {
  validateOsrmRouteDrivingCatalogCard,
  type OsrmRouteDrivingCatalogCard,
} from './osrm-route-driving-catalog-card';
import {
  OSRM_ROUTE_DRIVING_ENDPOINT,
  type OsrmRouteDrivingEntry,
} from './osrm-route-driving-catalog-draft';
export type OsrmRouteDrivingSendJudgeState = 'pending' | 'ready';
export type OsrmRouteDrivingDimState = 'pass' | 'pending' | 'fail';
export interface OsrmRouteDrivingBaweiDim { dim: string; state: OsrmRouteDrivingDimState; evidence: string; missing: string | null; }
export interface OsrmRouteDrivingBaweiInitialVerdict {
  source: 'osrm-route-driving'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OsrmRouteDrivingBaweiDim[]; verdict: OsrmRouteDrivingDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OsrmRouteDrivingSendJudgePack {
  kind: 'osrm-route-driving-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'osrm-route-driving'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OsrmRouteDrivingEntry[]; baweiInitial: OsrmRouteDrivingBaweiInitialVerdict;
}
export function transitionOsrmRouteDrivingSendJudge(
  from: OsrmRouteDrivingSendJudgeState, to: OsrmRouteDrivingSendJudgeState,
): OsrmRouteDrivingSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`osrm-route-driving sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOsrmRouteDrivingBaweiInitial(
  card: OsrmRouteDrivingCatalogCard,
): OsrmRouteDrivingBaweiInitialVerdict {
  const c = validateOsrmRouteDrivingCatalogCard(card);
  const e = c.entries;
  const dims: OsrmRouteDrivingBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 router.project-osrm.org OSRM 官方演示路由 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:OSRM 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OSRM_ROUTE_DRIVING_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段不垫数,样本为柏林三点路由 waypoints 三条、非全球路网全集)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,OSRM 演示服务/路网数据许可与再分发口径未核,不作商用假设',
      missing: '待补:OSRM 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'OSRM官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://router.project-osrm.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0 && x.lng >= -180 && x.lng <= 180 && x.lat >= -90 && x.lat <= 90) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}|${x.lng},${x.lat}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 OSRM 路由原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'osrm-route-driving', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOsrmRouteDrivingSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OsrmRouteDrivingSendJudgePack {
  const c = validateOsrmRouteDrivingCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('osrm-route-driving catalog sha256 mismatch');
  }
  const baweiInitial = judgeOsrmRouteDrivingBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`osrm-route-driving bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'osrm-route-driving-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionOsrmRouteDrivingSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'osrm-route-driving', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OsrmRouteDrivingCatalogCard };

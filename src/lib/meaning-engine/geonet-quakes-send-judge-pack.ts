// 意义引擎第一百八十门 GeoNet 新西兰地震目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m38-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段 totalResults=null 不垫数，实查 features 100 条
// (MMI=4 检索口径、非 GeoNet 全集)，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收 geometry/depth/quality 明细。
import {
  validateGeonetQuakesCatalogCard,
  type GeonetQuakesCatalogCard,
} from './geonet-quakes-catalog-card';
import {
  GEONET_QUAKES_ENDPOINT,
  type GeonetQuakesEntry,
} from './geonet-quakes-catalog-draft';
export type GeonetQuakesSendJudgeState = 'pending' | 'ready';
export type GeonetQuakesDimState = 'pass' | 'pending' | 'fail';
export interface GeonetQuakesBaweiDim { dim: string; state: GeonetQuakesDimState; evidence: string; missing: string | null; }
export interface GeonetQuakesBaweiInitialVerdict {
  source: 'geonet-quakes'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GeonetQuakesBaweiDim[]; verdict: GeonetQuakesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GeonetQuakesSendJudgePack {
  kind: 'geonet-quakes-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'geonet-quakes'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: GeonetQuakesEntry[]; baweiInitial: GeonetQuakesBaweiInitialVerdict;
}
export function transitionGeonetQuakesSendJudge(
  from: GeonetQuakesSendJudgeState, to: GeonetQuakesSendJudgeState,
): GeonetQuakesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`geonet-quakes sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGeonetQuakesBaweiInitial(
  card: GeonetQuakesCatalogCard,
): GeonetQuakesBaweiInitialVerdict {
  const c = validateGeonetQuakesCatalogCard(card);
  const e = c.entries;
  const dims: GeonetQuakesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.geonet.org.nz GeoNet 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:GeoNet (GNS Science) 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === GEONET_QUAKES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段不垫数,实查 features 100 条 MMI=4 检索口径、非 GeoNet 全集,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,GeoNet 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:GeoNet 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'GeoNet官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.geonet.org.nz/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.publicID.length > 0 && Number.isFinite(x.magnitude) && Number.isInteger(x.mmi)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.publicID).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 GeoNet 地震原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'geonet-quakes', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGeonetQuakesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): GeonetQuakesSendJudgePack {
  const c = validateGeonetQuakesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('geonet-quakes catalog sha256 mismatch');
  }
  const baweiInitial = judgeGeonetQuakesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`geonet-quakes bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'geonet-quakes-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionGeonetQuakesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'geonet-quakes', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.publicID) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GeonetQuakesCatalogCard };

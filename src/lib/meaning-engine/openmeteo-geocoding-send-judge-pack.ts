// 意义引擎第一百一十六门 Open-Meteo 地理编码目录卡→gw/阿拉丁送判包 + 八维初判
// （CMD254·liudi-real-s2h7-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数，totalResults=null 诚实不垫数，样本为 name=Berlin&count=3
// 返回三条，非全部匹配明细；机构归属未核诚实 pending 不垫数（不拿 endpoint
// 域名垫机构核查）；许可未核（unchecked）恒 pending，商用不假设；
// 样本只收 id/name/country/featureCode/timezone/population，不收精确坐标。
import {
  validateOpenMeteoGeocodingCatalogCard,
  type OpenMeteoGeocodingCatalogCard,
} from './openmeteo-geocoding-catalog-card';
import {
  OPENMETEO_GEOCODING_ENDPOINT,
  type OpenMeteoGeocodingEntry,
} from './openmeteo-geocoding-catalog-draft';
export type OpenMeteoGeocodingSendJudgeState = 'pending' | 'ready';
export type OpenMeteoGeocodingDimState = 'pass' | 'pending' | 'fail';
export interface OpenMeteoGeocodingBaweiDim { dim: string; state: OpenMeteoGeocodingDimState; evidence: string; missing: string | null; }
export interface OpenMeteoGeocodingBaweiInitialVerdict {
  source: 'openmeteo-geocoding'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenMeteoGeocodingBaweiDim[]; verdict: OpenMeteoGeocodingDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenMeteoGeocodingSendJudgePack {
  kind: 'openmeteo-geocoding-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'openmeteo-geocoding'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: OpenMeteoGeocodingEntry[]; baweiInitial: OpenMeteoGeocodingBaweiInitialVerdict;
}
export function transitionOpenMeteoGeocodingSendJudge(
  from: OpenMeteoGeocodingSendJudgeState, to: OpenMeteoGeocodingSendJudgeState,
): OpenMeteoGeocodingSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`openmeteo-geocoding sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenMeteoGeocodingBaweiInitial(
  card: OpenMeteoGeocodingCatalogCard,
): OpenMeteoGeocodingBaweiInitialVerdict {
  const c = validateOpenMeteoGeocodingCatalogCard(card);
  const e = c.entries;
  const dims: OpenMeteoGeocodingBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 geocoding-api.open-meteo.com 检索 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Open-Meteo 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENMETEO_GEOCODING_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数,样本返回三条非全部匹配明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记无钥匙 API,许可 unchecked/再分发口径未核,不作商用假设',
      missing: '待补:Open-Meteo 地理编码数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Open-Meteo官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://geocoding-api.open-meteo.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0
        && x.country.length > 0 && x.featureCode.length > 0 && x.timezone.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.name}/${x.country}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Open-Meteo 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'openmeteo-geocoding', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenMeteoGeocodingSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenMeteoGeocodingSendJudgePack {
  const c = validateOpenMeteoGeocodingCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('openmeteo-geocoding catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenMeteoGeocodingBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`openmeteo-geocoding bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'openmeteo-geocoding-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionOpenMeteoGeocodingSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'openmeteo-geocoding', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenMeteoGeocodingCatalogCard };

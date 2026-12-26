// 意义引擎第三十五门 Nominatim 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1aq-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// limit=3 截断、响应不回匹配总数，totalResults=null 不垫数，非全部 OSM 地点；
// 样本条目无机构字段，机构归属诚实 pending 不拿 nominatim.openstreetmap.org
// 托管域名垫数；许可未核恒 pending（样本 licence ODbL 字样仅源内），商用不假设。
import {
  validateNominatimCatalogCard,
  type NominatimCatalogCard,
} from './nominatim-catalog-card';
import {
  NOMINATIM_ENDPOINT,
  type NominatimEntry,
} from './nominatim-catalog-draft';
export type NominatimSendJudgeState = 'pending' | 'ready';
export type NominatimDimState = 'pass' | 'pending' | 'fail';
export interface NominatimBaweiDim { dim: string; state: NominatimDimState; evidence: string; missing: string | null; }
export interface NominatimBaweiInitialVerdict {
  source: 'nominatim'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NominatimBaweiDim[]; verdict: NominatimDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NominatimSendJudgePack {
  kind: 'nominatim-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nominatim'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NominatimEntry[]; baweiInitial: NominatimBaweiInitialVerdict;
}
export function transitionNominatimSendJudge(
  from: NominatimSendJudgeState, to: NominatimSendJudgeState,
): NominatimSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nominatim sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNominatimBaweiInitial(
  card: NominatimCatalogCard,
): NominatimBaweiInitialVerdict {
  const c = validateNominatimCatalogCard(card);
  const e = c.entries;
  const dims: NominatimBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目无时间字段,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有placeId/osmType/osmId/name/displayName/category/type/lat/lon,无机构字段,不拿 nominatim.openstreetmap.org 托管域名垫数',
      missing: '待补:Nominatim/OSMF 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NOMINATIM_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(limit=3截断不回总数,非全部OSM地点)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙接口,样本 licence ODbL 字样仅源内字段,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:OSM/Nominatim 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Nominatim官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://nominatim.openstreetmap.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name === 'Paris' && x.category === 'boundary' && x.type === 'administrative') ? 'pass' : 'fail',
      evidence: `places=${e.map(x => `${x.placeId}:${x.displayName}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读地点原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nominatim', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNominatimSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NominatimSendJudgePack {
  const c = validateNominatimCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nominatim catalog sha256 mismatch');
  }
  const baweiInitial = judgeNominatimBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nominatim bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nominatim-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionNominatimSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nominatim', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.osmType}/${x.osmId}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NominatimCatalogCard };

// 意义引擎第二十门 NOAA 潮汐站目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1aa-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=302 为 type=waterlevels 水位站类型口径，非全部站型；机构归属
// 诚实 pending——样本无运营机构字段，不拿 api.tidesandcurrents.noaa.gov 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateNoaaTidesCatalogCard,
  type NoaaTidesCatalogCard,
} from './noaa-tides-catalog-card';
import {
  NOAA_TIDES_ENDPOINT,
  type NoaaTidesEntry,
} from './noaa-tides-catalog-draft';
export type NoaaSendJudgeState = 'pending' | 'ready';
export type NoaaDimState = 'pass' | 'pending' | 'fail';
export interface NoaaBaweiDim { dim: string; state: NoaaDimState; evidence: string; missing: string | null; }
export interface NoaaBaweiInitialVerdict {
  source: 'noaa-tides'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NoaaBaweiDim[]; verdict: NoaaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NoaaSendJudgePack {
  kind: 'noaa-tides-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'noaa-tides'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NoaaTidesEntry[]; baweiInitial: NoaaBaweiInitialVerdict;
}
export function transitionNoaaSendJudge(
  from: NoaaSendJudgeState, to: NoaaSendJudgeState,
): NoaaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`noaa sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNoaaBaweiInitial(
  card: NoaaTidesCatalogCard,
): NoaaBaweiInitialVerdict {
  const c = validateNoaaTidesCatalogCard(card);
  const e = c.entries;
  const dims: NoaaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.length === 3 && !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本只有站号/站名/州/坐标/潮汐标志,无运营机构字段,不拿托管域名垫数',
      missing: '待补:NOAA CO-OPS 站点运营归属官方证据' },
    { dim: '可复现', state: c.endpoint === NOAA_TIDES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(waterlevels类型口径非全部站型)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:NOAA CO-OPS 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NOAA官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.tidesandcurrents.noaa.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.tidal === true && !!x.state) ? 'pass' : 'fail',
      evidence: `stations=${e.map(x => `${x.stationId}:${x.name},${x.state}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读站点原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'noaa-tides', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNoaaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NoaaSendJudgePack {
  const c = validateNoaaTidesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('noaa catalog sha256 mismatch');
  }
  const baweiInitial = judgeNoaaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`noaa bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'noaa-tides-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionNoaaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'noaa-tides', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.stationId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NoaaTidesCatalogCard };

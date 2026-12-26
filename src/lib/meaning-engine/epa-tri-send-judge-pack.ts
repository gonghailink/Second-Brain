// 意义引擎第二十二门 EPA Envirofacts TRI 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6ae-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 响应数组不回总数，totalResults=null 不冒充（样本仅 STATE_ABBR=CA 首窗 ROWS 0:2）；
// 样本条目无机构字段，机构归属诚实 pending 不拿 data.epa.gov 托管域名垫数；
// 许可未核恒 pending，商用不假设；街道地址/联系人电话/邮箱不入包。
import {
  validateEpaTriCatalogCard,
  type EpaTriCatalogCard,
} from './epa-tri-catalog-card';
import {
  EPA_TRI_ENDPOINT,
  type EpaTriEntry,
} from './epa-tri-catalog-draft';
export type EpaSendJudgeState = 'pending' | 'ready';
export type EpaDimState = 'pass' | 'pending' | 'fail';
export interface EpaBaweiDim { dim: string; state: EpaDimState; evidence: string; missing: string | null; }
export interface EpaBaweiInitialVerdict {
  source: 'epa-tri'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EpaBaweiDim[]; verdict: EpaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EpaSendJudgePack {
  kind: 'epa-tri-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'epa-tri'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EpaTriEntry[]; baweiInitial: EpaBaweiInitialVerdict;
}
export function transitionEpaSendJudge(
  from: EpaSendJudgeState, to: EpaSendJudgeState,
): EpaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`epa-tri sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEpaBaweiInitial(
  card: EpaTriCatalogCard,
): EpaBaweiInitialVerdict {
  const c = validateEpaTriCatalogCard(card);
  const e = c.entries;
  const dims: EpaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.length === 3 && !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目无记录时间字段,只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有设施/城市/县/州/region/关闭标志/registry,无机构字段,不拿 data.epa.gov 托管域名垫数',
      missing: '待补:TRI_FACILITY 表的 EPA Envirofacts 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === EPA_TRI_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(数组不回总数,CA首窗非全部TRI设施)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:EPA Envirofacts/TRI 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'EPA官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.epa.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.stateAbbr === 'CA' && x.region === '9') ? 'pass' : 'fail',
      evidence: `facilities=${e.map(x => `${x.triFacilityId}:${x.facilityName},${x.cityName}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读设施原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'epa-tri', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEpaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EpaSendJudgePack {
  const c = validateEpaTriCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('epa-tri catalog sha256 mismatch');
  }
  const baweiInitial = judgeEpaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`epa-tri bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'epa-tri-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionEpaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'epa-tri', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.triFacilityId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EpaTriCatalogCard };

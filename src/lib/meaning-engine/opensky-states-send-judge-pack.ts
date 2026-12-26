// 意义引擎第一百二十四门 OpenSky 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6i8-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=4 为 states 数组长度、瑞士空域 bbox 口径，样本前三条
// 非全部航空器明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可 unchecked 恒 pending，商用不假设；
// 样本只收 icao24/callsign/originCountry/onGround/velocity,不收精确经纬度/高度。
import {
  validateOpenskyStatesCatalogCard,
  type OpenskyStatesCatalogCard,
} from './opensky-states-catalog-card';
import {
  OPENSKY_STATES_ENDPOINT,
  type OpenskyState,
} from './opensky-states-catalog-draft';
export type OpenskyStatesSendJudgeState = 'pending' | 'ready';
export type OpenskyStatesDimState = 'pass' | 'pending' | 'fail';
export interface OpenskyStatesBaweiDim { dim: string; state: OpenskyStatesDimState; evidence: string; missing: string | null; }
export interface OpenskyStatesBaweiInitialVerdict {
  source: 'opensky-states'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpenskyStatesBaweiDim[]; verdict: OpenskyStatesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpenskyStatesSendJudgePack {
  kind: 'opensky-states-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'opensky-states'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OpenskyState[]; baweiInitial: OpenskyStatesBaweiInitialVerdict;
}
export function transitionOpenskyStatesSendJudge(
  from: OpenskyStatesSendJudgeState, to: OpenskyStatesSendJudgeState,
): OpenskyStatesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`opensky-states sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpenskyStatesBaweiInitial(
  card: OpenskyStatesCatalogCard,
): OpenskyStatesBaweiInitialVerdict {
  const c = validateOpenskyStatesCatalogCard(card);
  const e = c.entries;
  const dims: OpenskyStatesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 opensky-network.org api states,运营机构归属未核,不拿域名垫数',
      missing: '待补:OpenSky Network 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENSKY_STATES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(states 数组长度瑞士 bbox 口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记匿名无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:OpenSky 航空器状态数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'OpenSky官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://opensky-network.org/api/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9a-f]{6}$/.test(x.icao24)
        && x.callsign.length > 0 && x.originCountry.length > 0
        && typeof x.onGround === 'boolean' && x.velocity >= 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.icao24}:${x.callsign}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 OpenSky 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'opensky-states', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpenskyStatesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpenskyStatesSendJudgePack {
  const c = validateOpenskyStatesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('opensky-states catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpenskyStatesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`opensky-states bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'opensky-states-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionOpenskyStatesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'opensky-states', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.icao24}:${x.callsign}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpenskyStatesCatalogCard };

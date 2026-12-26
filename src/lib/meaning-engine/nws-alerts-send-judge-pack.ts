// 意义引擎第十六门 NWS 天气警报目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1w-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=6 为 Extreme 查询命中口径，非全量总数；许可未核恒 pending，商用不假设。
import {
  validateNwsAlertsCatalogCard,
  type NwsAlertsCatalogCard,
} from './nws-alerts-catalog-card';
import {
  NWS_ALERTS_ENDPOINT,
  type NwsAlertEntry,
} from './nws-alerts-catalog-draft';
export type NwsSendJudgeState = 'pending' | 'ready';
export type NwsDimState = 'pass' | 'pending' | 'fail';
export interface NwsBaweiDim { dim: string; state: NwsDimState; evidence: string; missing: string | null; }
export interface NwsBaweiInitialVerdict {
  source: 'nws-alerts'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NwsBaweiDim[]; verdict: NwsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NwsSendJudgePack {
  kind: 'nws-alerts-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nws-alerts'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; alertIds: string[]; };
  entries: NwsAlertEntry[]; baweiInitial: NwsBaweiInitialVerdict;
}
export function transitionNwsSendJudge(
  from: NwsSendJudgeState, to: NwsSendJudgeState,
): NwsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nws sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNwsBaweiInitial(
  card: NwsAlertsCatalogCard,
): NwsBaweiInitialVerdict {
  const c = validateNwsAlertsCatalogCard(card);
  const e = c.entries;
  const dims: NwsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every(x => Date.parse(x.effective) < Date.parse(x.expires)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} effective=${e.map(x => x.effective).join(',')} expires=${e.map(x => x.expires).join(',')}`, missing: null },
    { dim: '机构归属', state: e.every(x => x.senderName.startsWith('NWS ')) ? 'pass' : 'fail',
      evidence: `senderNames=${e.map(x => x.senderName).join(' | ')}`, missing: null },
    { dim: '可复现', state: c.endpoint === NWS_ALERTS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(features命中口径非全量)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:NWS/NOAA 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NWS官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.weather.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.severity === 'Extreme' && x.status === 'Actual' && x.event !== '' && x.id.startsWith('urn:oid:')) ? 'pass' : 'fail',
      evidence: `events=${e.map(x => x.event).join(',')} severities=${e.map(x => x.severity).join(',')} messageTypes=${e.map(x => x.messageType).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读警报原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nws-alerts', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNwsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NwsSendJudgePack {
  const c = validateNwsAlertsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nws catalog sha256 mismatch');
  }
  const baweiInitial = judgeNwsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nws bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nws-alerts-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionNwsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nws-alerts', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, alertIds: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NwsAlertsCatalogCard };

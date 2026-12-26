// 意义引擎第三十八门 TfL 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2ap-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=11 为 tube 模式线路清单口径，非全部 TfL 模式/线路；
// 样本条目无机构字段，机构归属诚实 pending 不拿 api.tfl.gov.uk 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateTflTubeCatalogCard,
  type TflTubeCatalogCard,
} from './tfl-tube-catalog-card';
import {
  TFL_TUBE_ENDPOINT,
  type TflTubeEntry,
} from './tfl-tube-catalog-draft';
export type TflTubeSendJudgeState = 'pending' | 'ready';
export type TflTubeDimState = 'pass' | 'pending' | 'fail';
export interface TflTubeBaweiDim { dim: string; state: TflTubeDimState; evidence: string; missing: string | null; }
export interface TflTubeBaweiInitialVerdict {
  source: 'tfl-tube-status'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: TflTubeBaweiDim[]; verdict: TflTubeDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface TflTubeSendJudgePack {
  kind: 'tfl-tube-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'tfl-tube-status'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: TflTubeEntry[]; baweiInitial: TflTubeBaweiInitialVerdict;
}
export function transitionTflTubeSendJudge(
  from: TflTubeSendJudgeState, to: TflTubeSendJudgeState,
): TflTubeSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`tfl sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeTflTubeBaweiInitial(
  card: TflTubeCatalogCard,
): TflTubeBaweiInitialVerdict {
  const c = validateTflTubeCatalogCard(card);
  const e = c.entries;
  const dims: TflTubeBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(线路状态为抓取时刻快照,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有线路 id/name/modeName/状态,无机构字段,不拿 api.tfl.gov.uk 托管域名垫数',
      missing: '待补:Transport for London 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === TFL_TUBE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(tube模式线路清单口径非全部TfL)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:TfL 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'TfL官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.tfl.gov.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z]+(-[a-z]+)*$/.test(x.id) && !!x.name && x.modeName === 'tube' && !!x.statusSeverityDescription) ? 'pass' : 'fail',
      evidence: `lines=${e.map(x => `${x.id}:${x.name}:${x.statusSeverityDescription}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读线路状态原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'tfl-tube-status', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildTflTubeSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): TflTubeSendJudgePack {
  const c = validateTflTubeCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('tfl catalog sha256 mismatch');
  }
  const baweiInitial = judgeTflTubeBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`tfl bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'tfl-tube-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionTflTubeSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'tfl-tube-status', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { TflTubeCatalogCard };

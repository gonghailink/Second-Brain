// 意义引擎第四十二门 RIPEstat 公告前缀目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1ay-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=8 为 resource=AS3333 查询口径，非全部互联网路由/AS；
// 样本条目无机构字段，机构归属诚实 pending 不垫数；许可未核恒 pending，商用不假设。
import {
  validateRipestatCatalogCard,
  type RipestatCatalogCard,
} from './ripestat-announced-prefixes-catalog-card';
import {
  RIPESTAT_ENDPOINT,
  type RipestatPrefixEntry,
} from './ripestat-announced-prefixes-catalog-draft';
export type RipestatSendJudgeState = 'pending' | 'ready';
export type RipestatDimState = 'pass' | 'pending' | 'fail';
export interface RipestatBaweiDim { dim: string; state: RipestatDimState; evidence: string; missing: string | null; }
export interface RipestatBaweiInitialVerdict {
  source: 'ripestat-announced-prefixes'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: RipestatBaweiDim[]; verdict: RipestatDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface RipestatSendJudgePack {
  kind: 'ripestat-announced-prefixes-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ripestat-announced-prefixes'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: RipestatPrefixEntry[]; baweiInitial: RipestatBaweiInitialVerdict;
}
export function transitionRipestatSendJudge(
  from: RipestatSendJudgeState, to: RipestatSendJudgeState,
): RipestatSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ripestat sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeRipestatBaweiInitial(
  card: RipestatCatalogCard,
): RipestatBaweiInitialVerdict {
  const c = validateRipestatCatalogCard(card);
  const e = c.entries;
  const dims: RipestatBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(公告前缀为抓取时刻快照,timeline 逐条登记)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 prefix/timeline,无机构字段,不拿 stat.ripe.net 托管域名垫数',
      missing: '待补:RIPE NCC 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === RIPESTAT_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(AS3333查询口径非全部路由)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:RIPEstat 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'RIPE官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://stat.ripe.net/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => !!x.prefix && !!x.timelineStart && !!x.timelineEnd) ? 'pass' : 'fail',
      evidence: `prefixes=${e.map(x => x.prefix).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读前缀原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ripestat-announced-prefixes', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildRipestatSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): RipestatSendJudgePack {
  const c = validateRipestatCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ripestat catalog sha256 mismatch');
  }
  const baweiInitial = judgeRipestatBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ripestat bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ripestat-announced-prefixes-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionRipestatSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ripestat-announced-prefixes', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.prefix) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { RipestatCatalogCard };

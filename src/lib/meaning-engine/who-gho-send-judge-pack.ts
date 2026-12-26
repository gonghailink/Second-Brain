// 意义引擎第二十三门 WHO GHO 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1ae-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=3099 为 @odata.count 英文指标口径，非全部语言/全部 WHO 数据；
// 样本条目无机构字段，机构归属诚实 pending 不拿 ghoapi.azureedge.net 托管域名垫数；
// 许可未核恒 pending，商用不假设；2 条 Archived 明标不冒充现行指标。
import {
  validateWhoGhoCatalogCard,
  type WhoGhoCatalogCard,
} from './who-gho-catalog-card';
import {
  WHO_GHO_ENDPOINT,
  type WhoGhoEntry,
} from './who-gho-catalog-draft';
export type WhoGhoSendJudgeState = 'pending' | 'ready';
export type WhoGhoDimState = 'pass' | 'pending' | 'fail';
export interface WhoGhoBaweiDim { dim: string; state: WhoGhoDimState; evidence: string; missing: string | null; }
export interface WhoGhoBaweiInitialVerdict {
  source: 'who-gho'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: WhoGhoBaweiDim[]; verdict: WhoGhoDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface WhoGhoSendJudgePack {
  kind: 'who-gho-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'who-gho'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: WhoGhoEntry[]; baweiInitial: WhoGhoBaweiInitialVerdict;
}
export function transitionWhoGhoSendJudge(
  from: WhoGhoSendJudgeState, to: WhoGhoSendJudgeState,
): WhoGhoSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`who-gho sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeWhoGhoBaweiInitial(
  card: WhoGhoCatalogCard,
): WhoGhoBaweiInitialVerdict {
  const c = validateWhoGhoCatalogCard(card);
  const e = c.entries;
  const dims: WhoGhoBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(2/3样本指标明标Archived不冒充现行)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有指标代码/名称/语言,无机构字段,不拿 ghoapi.azureedge.net 托管域名垫数',
      missing: '待补:WHO Global Health Observatory 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === WHO_GHO_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(@odata.count英文指标口径非全部WHO数据)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:WHO GHO 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'WHO官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://ghoapi.azureedge.net/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.language === 'EN') ? 'pass' : 'fail',
      evidence: `indicators=${e.map(x => x.indicatorCode).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读指标原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'who-gho', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildWhoGhoSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): WhoGhoSendJudgePack {
  const c = validateWhoGhoCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('who-gho catalog sha256 mismatch');
  }
  const baweiInitial = judgeWhoGhoBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`who-gho bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'who-gho-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionWhoGhoSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'who-gho', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.indicatorCode) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { WhoGhoCatalogCard };

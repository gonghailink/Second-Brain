// 意义引擎第十八门 USAspending 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2z-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=null 响应不回总数（hasNext=true），不冒充全部联邦授予；机构归属
// 诚实 pending——样本只有授予机构（DoD/DoE），无数据运营方（USAspending/财政部）
// 字段，不拿 api.usaspending.gov 托管域名垫数；许可未核恒 pending，商用不假设。
import {
  validateUsaspendingCatalogCard,
  type UsaspendingCatalogCard,
} from './usaspending-catalog-card';
import {
  USASPENDING_ENDPOINT,
  type UsaspendingEntry,
} from './usaspending-catalog-draft';
export type UsaspendingSendJudgeState = 'pending' | 'ready';
export type UsaspendingDimState = 'pass' | 'pending' | 'fail';
export interface UsaspendingBaweiDim { dim: string; state: UsaspendingDimState; evidence: string; missing: string | null; }
export interface UsaspendingBaweiInitialVerdict {
  source: 'usaspending'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UsaspendingBaweiDim[]; verdict: UsaspendingDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UsaspendingSendJudgePack {
  kind: 'usaspending-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'usaspending'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UsaspendingEntry[]; baweiInitial: UsaspendingBaweiInitialVerdict;
}
export function transitionUsaspendingSendJudge(
  from: UsaspendingSendJudgeState, to: UsaspendingSendJudgeState,
): UsaspendingSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`usaspending sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUsaspendingBaweiInitial(
  card: UsaspendingCatalogCard,
): UsaspendingBaweiInitialVerdict {
  const c = validateUsaspendingCatalogCard(card);
  const e = c.entries;
  const dims: UsaspendingBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.length === 3 && !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} queryWindow=2025-10-01..2026-12-25(查询口径非合同起始)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本只有授予机构(Department of Defense/Energy),无数据运营方字段,不拿托管域名垫数',
      missing: '待补:USAspending/美国财政部数据运营归属官方证据' },
    { dim: '可复现', state: c.endpoint === USASPENDING_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(hasNext=true,非全部联邦授予)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:USAspending 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'USAspending官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.usaspending.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.awardAmount > 0 && !!x.awardingAgency)
        && e[0].awardAmount >= e[1].awardAmount && e[1].awardAmount >= e[2].awardAmount ? 'pass' : 'fail',
      evidence: `awards=${e.map(x => `${x.awardId}:${x.recipientName}/${x.awardingAgency}/$${x.awardAmount}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读授予原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'usaspending', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUsaspendingSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UsaspendingSendJudgePack {
  const c = validateUsaspendingCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('usaspending catalog sha256 mismatch');
  }
  const baweiInitial = judgeUsaspendingBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`usaspending bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'usaspending-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionUsaspendingSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'usaspending', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.awardId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UsaspendingCatalogCard };

// 意义引擎第三十门 UK Police 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2ah-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=44 为 /api/forces 警队清单口径，非全部英国警务数据/犯罪记录；
// 样本条目无机构字段，机构归属诚实 pending 不拿 data.police.uk 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateUkPoliceCatalogCard,
  type UkPoliceCatalogCard,
} from './uk-police-catalog-card';
import {
  UK_POLICE_ENDPOINT,
  type UkPoliceEntry,
} from './uk-police-catalog-draft';
export type UkPoliceSendJudgeState = 'pending' | 'ready';
export type UkPoliceDimState = 'pass' | 'pending' | 'fail';
export interface UkPoliceBaweiDim { dim: string; state: UkPoliceDimState; evidence: string; missing: string | null; }
export interface UkPoliceBaweiInitialVerdict {
  source: 'uk-police'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UkPoliceBaweiDim[]; verdict: UkPoliceDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UkPoliceSendJudgePack {
  kind: 'uk-police-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'uk-police'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UkPoliceEntry[]; baweiInitial: UkPoliceBaweiInitialVerdict;
}
export function transitionUkPoliceSendJudge(
  from: UkPoliceSendJudgeState, to: UkPoliceSendJudgeState,
): UkPoliceSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`uk-police sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUkPoliceBaweiInitial(
  card: UkPoliceCatalogCard,
): UkPoliceBaweiInitialVerdict {
  const c = validateUkPoliceCatalogCard(card);
  const e = c.entries;
  const dims: UkPoliceBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目无记录时间,时间维只认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有警队id/警队名,无机构字段,不拿 data.police.uk 托管域名垫数',
      missing: '待补:data.police.uk 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === UK_POLICE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(/api/forces警队清单口径非全部英国警务数据/犯罪记录)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:data.police.uk 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'UKPolice官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://data.police.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z]+(?:-[a-z]+)*$/.test(x.id) && !!x.name) ? 'pass' : 'fail',
      evidence: `forces=${e.map(x => `${x.id}:${x.name}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读警队原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'uk-police', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUkPoliceSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UkPoliceSendJudgePack {
  const c = validateUkPoliceCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('uk-police catalog sha256 mismatch');
  }
  const baweiInitial = judgeUkPoliceBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`uk-police bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'uk-police-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionUkPoliceSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'uk-police', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UkPoliceCatalogCard };

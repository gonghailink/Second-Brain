// 意义引擎第三十七门 UK Parliament Members 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6au-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=53 为 Name=Smith 查询口径，非全部议会成员/全部历史成员；
// 样本条目无机构字段，机构归属诚实 pending 不拿 members-api.parliament.uk 托管域名垫数；
// 许可未核恒 pending，商用不假设。
import {
  validateUkParliamentMembersCatalogCard,
  type UkParliamentMembersCatalogCard,
} from './uk-parliament-members-catalog-card';
import {
  UK_PARLIAMENT_MEMBERS_ENDPOINT,
  type UkParliamentMemberEntry,
} from './uk-parliament-members-catalog-draft';
export type UkParliamentMembersSendJudgeState = 'pending' | 'ready';
export type UkParliamentMembersDimState = 'pass' | 'pending' | 'fail';
export interface UkParliamentMembersBaweiDim { dim: string; state: UkParliamentMembersDimState; evidence: string; missing: string | null; }
export interface UkParliamentMembersBaweiInitialVerdict {
  source: 'uk-parliament-members'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UkParliamentMembersBaweiDim[]; verdict: UkParliamentMembersDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UkParliamentMembersSendJudgePack {
  kind: 'uk-parliament-members-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'uk-parliament-members'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: UkParliamentMemberEntry[]; baweiInitial: UkParliamentMembersBaweiInitialVerdict;
}
export function transitionUkParliamentMembersSendJudge(
  from: UkParliamentMembersSendJudgeState, to: UkParliamentMembersSendJudgeState,
): UkParliamentMembersSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`uk-parliament-members sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUkParliamentMembersBaweiInitial(
  card: UkParliamentMembersCatalogCard,
): UkParliamentMembersBaweiInitialVerdict {
  const c = validateUkParliamentMembersCatalogCard(card);
  const e = c.entries;
  const dims: UkParliamentMembersBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}(条目有 membershipStartDate,时间维认抓取时刻)`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有成员/政党/院别字段,无机构字段,不拿 members-api.parliament.uk 托管域名垫数',
      missing: '待补:members-api.parliament.uk 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === UK_PARLIAMENT_MEMBERS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(Name=Smith查询口径非全部议会成员/全部历史成员)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:UK Parliament 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'UKParliament官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://members-api.parliament.uk/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.nameDisplayAs.includes('Smith') && !!x.party) ? 'pass' : 'fail',
      evidence: `members=${e.map(x => `${x.id}:${x.nameDisplayAs}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读成员原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'uk-parliament-members', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUkParliamentMembersSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UkParliamentMembersSendJudgePack {
  const c = validateUkParliamentMembersCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('uk-parliament-members catalog sha256 mismatch');
  }
  const baweiInitial = judgeUkParliamentMembersBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`uk-parliament-members bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'uk-parliament-members-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionUkParliamentMembersSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'uk-parliament-members', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UkParliamentMembersCatalogCard };

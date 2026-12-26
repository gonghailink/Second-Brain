// 意义引擎第一百六十四门 NSF 科研资助目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k26-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口 metadata 明示 totalCount=10000 明标 keyword=quantum 查询口径
// （疑似封顶值，不冒充 NSF 全集），样本前三条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 abstractText/piEmail/电话/地址。
import {
  validateNsfAwardsCatalogCard,
  type NsfAwardsCatalogCard,
} from './nsf-awards-catalog-card';
import {
  NSF_AWARDS_ENDPOINT,
  type NsfAwardEntry,
} from './nsf-awards-catalog-draft';
export type NsfAwardsSendJudgeState = 'pending' | 'ready';
export type NsfAwardsDimState = 'pass' | 'pending' | 'fail';
export interface NsfAwardsBaweiDim { dim: string; state: NsfAwardsDimState; evidence: string; missing: string | null; }
export interface NsfAwardsBaweiInitialVerdict {
  source: 'nsf-awards'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NsfAwardsBaweiDim[]; verdict: NsfAwardsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NsfAwardsSendJudgePack {
  kind: 'nsf-awards-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nsf-awards'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NsfAwardEntry[]; baweiInitial: NsfAwardsBaweiInitialVerdict;
}
export function transitionNsfAwardsSendJudge(
  from: NsfAwardsSendJudgeState, to: NsfAwardsSendJudgeState,
): NsfAwardsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nsf-awards sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNsfAwardsBaweiInitial(
  card: NsfAwardsCatalogCard,
): NsfAwardsBaweiInitialVerdict {
  const c = validateNsfAwardsCatalogCard(card);
  const e = c.entries;
  const dims: NsfAwardsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.nsf.gov 官方 Awards API,运营机构归属未核,不拿域名垫数',
      missing: '待补:NSF 科研资助目录运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === NSF_AWARDS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(接口 metadata 明示 totalCount keyword=quantum 查询口径疑似封顶,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,资助目录元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:NSF 资助目录元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NSF官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.nsf.gov/services/v1/awards.json') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id.length > 0
        && x.title.length > 0 && x.awardeeName.length > 0 && Number.isFinite(x.fundsObligatedAmt)
        && x.startDate.length > 0 && x.expDate.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}@${x.awardeeName}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 NSF Awards API 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nsf-awards', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNsfAwardsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NsfAwardsSendJudgePack {
  const c = validateNsfAwardsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nsf-awards catalog sha256 mismatch');
  }
  const baweiInitial = judgeNsfAwardsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nsf-awards bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nsf-awards-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionNsfAwardsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nsf-awards', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}@${x.awardeeName}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NsfAwardsCatalogCard };

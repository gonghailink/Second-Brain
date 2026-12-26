// 意义引擎第一百九十三门 Agify 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m56-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给预测总数字段 totalResults=null 不垫数，本次实查 3 个姓名、
// 样本即所查三名非全部明细；预测非事实明标；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 count 明细。
import {
  validateAgifyNameAgeCatalogCard,
  type AgifyNameAgeCatalogCard,
} from './agify-name-age-catalog-card';
import {
  AGIFY_NAME_AGE_ENDPOINT,
  type AgifyNameAgeEntry,
} from './agify-name-age-catalog-draft';
export type AgifyNameAgeSendJudgeState = 'pending' | 'ready';
export type AgifyNameAgeDimState = 'pass' | 'pending' | 'fail';
export interface AgifyNameAgeBaweiDim { dim: string; state: AgifyNameAgeDimState; evidence: string; missing: string | null; }
export interface AgifyNameAgeBaweiInitialVerdict {
  source: 'agify-name-age'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: AgifyNameAgeBaweiDim[]; verdict: AgifyNameAgeDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface AgifyNameAgeSendJudgePack {
  kind: 'agify-name-age-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'agify-name-age'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: AgifyNameAgeEntry[]; baweiInitial: AgifyNameAgeBaweiInitialVerdict;
}
export function transitionAgifyNameAgeSendJudge(
  from: AgifyNameAgeSendJudgeState, to: AgifyNameAgeSendJudgeState,
): AgifyNameAgeSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`agify-name-age sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeAgifyNameAgeBaweiInitial(
  card: AgifyNameAgeCatalogCard,
): AgifyNameAgeBaweiInitialVerdict {
  const c = validateAgifyNameAgeCatalogCard(card);
  const e = c.entries;
  const dims: AgifyNameAgeBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.agify.io 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:agify.io 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === AGIFY_NAME_AGE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(per-name count为样本量口径不垫数,本次实查3个姓名、样本即所查三名非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,agify.io 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:agify.io 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Agify官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.agify.io') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.name.length > 0 && Number.isInteger(x.age) && x.age > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.name}|${x.age}`).join(' | ')} (预测非事实)`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 agify.io 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'agify-name-age', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildAgifyNameAgeSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): AgifyNameAgeSendJudgePack {
  const c = validateAgifyNameAgeCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('agify-name-age catalog sha256 mismatch');
  }
  const baweiInitial = judgeAgifyNameAgeBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`agify-name-age bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'agify-name-age-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionAgifyNameAgeSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'agify-name-age', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { AgifyNameAgeCatalogCard };

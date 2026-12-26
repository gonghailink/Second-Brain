// 意义引擎第一百九十七门 FBI 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k69-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// total=1293 为名单集合口径 totalResults=1293 明标非全部明细，本次实查 3 条、
// 样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收个人明细字段。
import {
  validateFbiWantedCatalogCard,
  type FbiWantedCatalogCard,
} from './fbi-wanted-catalog-card';
import {
  FBI_WANTED_ENDPOINT,
  type FbiWantedEntry,
} from './fbi-wanted-catalog-draft';
export type FbiWantedSendJudgeState = 'pending' | 'ready';
export type FbiWantedDimState = 'pass' | 'pending' | 'fail';
export interface FbiWantedBaweiDim { dim: string; state: FbiWantedDimState; evidence: string; missing: string | null; }
export interface FbiWantedBaweiInitialVerdict {
  source: 'fbi-wanted'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FbiWantedBaweiDim[]; verdict: FbiWantedDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FbiWantedSendJudgePack {
  kind: 'fbi-wanted-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'fbi-wanted'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: 1293; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: FbiWantedEntry[]; baweiInitial: FbiWantedBaweiInitialVerdict;
}
export function transitionFbiWantedSendJudge(
  from: FbiWantedSendJudgeState, to: FbiWantedSendJudgeState,
): FbiWantedSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`fbi-wanted sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFbiWantedBaweiInitial(
  card: FbiWantedCatalogCard,
): FbiWantedBaweiInitialVerdict {
  const c = validateFbiWantedCatalogCard(card);
  const e = c.entries;
  const dims: FbiWantedBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.fbi.gov 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:api.fbi.gov 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === FBI_WANTED_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=1293(total为名单集合口径明标非全部明细,本次实查3条、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,api.fbi.gov 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:api.fbi.gov 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'FBI官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.fbi.gov') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.uid.length > 0 && x.title.length > 0 && x.status.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.uid}|${x.title}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 api.fbi.gov 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'fbi-wanted', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFbiWantedSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): FbiWantedSendJudgePack {
  const c = validateFbiWantedCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('fbi-wanted catalog sha256 mismatch');
  }
  const baweiInitial = judgeFbiWantedBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`fbi-wanted bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'fbi-wanted-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionFbiWantedSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'fbi-wanted', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 1293, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.uid) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FbiWantedCatalogCard };

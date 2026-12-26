// 意义引擎第九十三门 WoRMS 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3d3-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 响应数组 50 条（分页上限）、未给总数，totalResults=null 诚实不垫数；
// name=Gadus like=true marine_only=true 查询口径，样本为第一页三条，
// 非全部 WoRMS 名录明细；机构归属未核诚实 pending 不垫数（不拿 endpoint
// 域名垫机构核查）；许可未核恒 pending，商用不假设；样本只收
// aphiaId/scientificName/authority/status/rank/family，不收 url/citation/分类阶元全表。
import {
  validateWormsAphiaRecordsCatalogCard,
  type WormsAphiaRecordsCatalogCard,
} from './worms-aphia-records-catalog-card';
import {
  WORMS_APHIA_RECORDS_ENDPOINT,
  type WormsAphiaEntry,
} from './worms-aphia-records-catalog-draft';
export type WormsAphiaRecordsSendJudgeState = 'pending' | 'ready';
export type WormsAphiaRecordsDimState = 'pass' | 'pending' | 'fail';
export interface WormsAphiaRecordsBaweiDim { dim: string; state: WormsAphiaRecordsDimState; evidence: string; missing: string | null; }
export interface WormsAphiaRecordsBaweiInitialVerdict {
  source: 'worms-aphia-records'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: WormsAphiaRecordsBaweiDim[]; verdict: WormsAphiaRecordsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface WormsAphiaRecordsSendJudgePack {
  kind: 'worms-aphia-records-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'worms-aphia-records'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: WormsAphiaEntry[]; baweiInitial: WormsAphiaRecordsBaweiInitialVerdict;
}
export function transitionWormsAphiaRecordsSendJudge(
  from: WormsAphiaRecordsSendJudgeState, to: WormsAphiaRecordsSendJudgeState,
): WormsAphiaRecordsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`worms-aphia-records sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeWormsAphiaRecordsBaweiInitial(
  card: WormsAphiaRecordsCatalogCard,
): WormsAphiaRecordsBaweiInitialVerdict {
  const c = validateWormsAphiaRecordsCatalogCard(card);
  const e = c.entries;
  const dims: WormsAphiaRecordsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 marinespecies.org 官方 REST AphiaRecordsByName,运营机构归属未核,不拿域名垫数',
      missing: '待补:WoRMS 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === WORMS_APHIA_RECORDS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(响应数组50条分页上限未给总数不垫数,name=Gadus like=true marine_only=true 查询口径,样本第一页三条非全部名录明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 REST,许可/再分发口径未核,不作商用假设',
      missing: '待补:WoRMS 名录目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'WoRMS官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.marinespecies.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.aphiaId) && x.aphiaId > 0
        && x.scientificName.length > 0 && x.authority.length > 0
        && x.status.length > 0 && x.rank.length > 0 && x.family.length > 0
        && !('url' in x) && !('citation' in x)) ? 'pass' : 'fail',
      evidence: `aphiaIds=${e.map(x => x.aphiaId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 WoRMS 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'worms-aphia-records', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildWormsAphiaRecordsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): WormsAphiaRecordsSendJudgePack {
  const c = validateWormsAphiaRecordsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('worms-aphia-records catalog sha256 mismatch');
  }
  const baweiInitial = judgeWormsAphiaRecordsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`worms-aphia-records bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'worms-aphia-records-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionWormsAphiaRecordsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'worms-aphia-records', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => String(x.aphiaId)) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { WormsAphiaRecordsCatalogCard };

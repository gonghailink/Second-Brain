// 意义引擎第一百八十一门 openSenseMap 传感站目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m41-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段 totalResults=null 不垫数，实查返回 3 站
// (limit=3 口径、非 openSenseMap 全集)，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收经纬度/图片/描述/链接明细。
import {
  validateOpensensemapBoxesCatalogCard,
  type OpensensemapBoxesCatalogCard,
} from './opensensemap-boxes-catalog-card';
import {
  OPENSENSEMAP_BOXES_ENDPOINT,
  type OpensensemapBoxesEntry,
} from './opensensemap-boxes-catalog-draft';
export type OpensensemapBoxesSendJudgeState = 'pending' | 'ready';
export type OpensensemapBoxesDimState = 'pass' | 'pending' | 'fail';
export interface OpensensemapBoxesBaweiDim { dim: string; state: OpensensemapBoxesDimState; evidence: string; missing: string | null; }
export interface OpensensemapBoxesBaweiInitialVerdict {
  source: 'opensensemap-boxes'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: OpensensemapBoxesBaweiDim[]; verdict: OpensensemapBoxesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface OpensensemapBoxesSendJudgePack {
  kind: 'opensensemap-boxes-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'opensensemap-boxes'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: OpensensemapBoxesEntry[]; baweiInitial: OpensensemapBoxesBaweiInitialVerdict;
}
export function transitionOpensensemapBoxesSendJudge(
  from: OpensensemapBoxesSendJudgeState, to: OpensensemapBoxesSendJudgeState,
): OpensensemapBoxesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`opensensemap-boxes sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeOpensensemapBoxesBaweiInitial(
  card: OpensensemapBoxesCatalogCard,
): OpensensemapBoxesBaweiInitialVerdict {
  const c = validateOpensensemapBoxesCatalogCard(card);
  const e = c.entries;
  const dims: OpensensemapBoxesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.opensensemap.org openSenseMap 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:openSenseMap 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === OPENSENSEMAP_BOXES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段不垫数,实查返回 3 站 limit=3 口径、非 openSenseMap 全集,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,openSenseMap 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:openSenseMap 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'openSenseMap官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.opensensemap.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id.length > 0 && x.name.length > 0 && x.model.length > 0 && x.exposure.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}|${x.name}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 openSenseMap 传感站原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'opensensemap-boxes', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildOpensensemapBoxesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): OpensensemapBoxesSendJudgePack {
  const c = validateOpensensemapBoxesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('opensensemap-boxes catalog sha256 mismatch');
  }
  const baweiInitial = judgeOpensensemapBoxesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`opensensemap-boxes bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'opensensemap-boxes-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionOpensensemapBoxesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'opensensemap-boxes', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { OpensensemapBoxesCatalogCard };

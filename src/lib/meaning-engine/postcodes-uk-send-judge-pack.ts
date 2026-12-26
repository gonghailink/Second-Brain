// 意义引擎第一百四十二门 Postcodes.io 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k6-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数 totalResults=null 不垫数，样本前三条非全部邮编明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收经纬度/坐标/选区明细。
import {
  validatePostcodesUkCatalogCard,
  type PostcodesUkCatalogCard,
} from './postcodes-uk-catalog-card';
import {
  POSTCODES_ENDPOINT,
  type PostcodesEntry,
} from './postcodes-uk-catalog-draft';
export type PostcodesUkSendJudgeState = 'pending' | 'ready';
export type PostcodesUkDimState = 'pass' | 'pending' | 'fail';
export interface PostcodesUkBaweiDim { dim: string; state: PostcodesUkDimState; evidence: string; missing: string | null; }
export interface PostcodesUkBaweiInitialVerdict {
  source: 'postcodes-uk'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PostcodesUkBaweiDim[]; verdict: PostcodesUkDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PostcodesUkSendJudgePack {
  kind: 'postcodes-uk-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'postcodes-uk'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PostcodesEntry[]; baweiInitial: PostcodesUkBaweiInitialVerdict;
}
export function transitionPostcodesUkSendJudge(
  from: PostcodesUkSendJudgeState, to: PostcodesUkSendJudgeState,
): PostcodesUkSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`postcodes-uk sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePostcodesUkBaweiInitial(
  card: PostcodesUkCatalogCard,
): PostcodesUkBaweiInitialVerdict {
  const c = validatePostcodesUkCatalogCard(card);
  const e = c.entries;
  const dims: PostcodesUkBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.postcodes.io 公开 REST API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Postcodes.io 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === POSTCODES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,邮编数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Postcodes.io 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Postcodes官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.postcodes.io/postcodes') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.postcode.startsWith('SW1A ')
        && x.outcode === 'SW1A' && x.country.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.postcode}:${x.adminDistrict}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Postcodes.io 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'postcodes-uk', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPostcodesUkSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PostcodesUkSendJudgePack {
  const c = validatePostcodesUkCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('postcodes-uk catalog sha256 mismatch');
  }
  const baweiInitial = judgePostcodesUkBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`postcodes-uk bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'postcodes-uk-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionPostcodesUkSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'postcodes-uk', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.postcode}:${x.outcode}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PostcodesUkCatalogCard };

// 意义引擎第一百四十七门 Socrata 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m5-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口明示 resultSetSize=10000，totalResults=10000 明标目录检索口径
// （非 Socrata 全集），样本前三条非全部数据集明细；机构归属未核
// 诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 description/columns/owner 明细。
import {
  validateSocrataCatalogCard,
  type SocrataCatalogCard,
} from './socrata-catalog-catalog-card';
import {
  SOCRATA_CATALOG_ENDPOINT,
  type SocrataCatalogEntry,
} from './socrata-catalog-catalog-draft';
export type SocrataSendJudgeState = 'pending' | 'ready';
export type SocrataDimState = 'pass' | 'pending' | 'fail';
export interface SocrataBaweiDim { dim: string; state: SocrataDimState; evidence: string; missing: string | null; }
export interface SocrataBaweiInitialVerdict {
  source: 'socrata-catalog'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: SocrataBaweiDim[]; verdict: SocrataDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface SocrataSendJudgePack {
  kind: 'socrata-catalog-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'socrata-catalog'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: SocrataCatalogEntry[]; baweiInitial: SocrataBaweiInitialVerdict;
}
export function transitionSocrataSendJudge(
  from: SocrataSendJudgeState, to: SocrataSendJudgeState,
): SocrataSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`socrata-catalog sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeSocrataBaweiInitial(
  card: SocrataCatalogCard,
): SocrataBaweiInitialVerdict {
  const c = validateSocrataCatalogCard(card);
  const e = c.entries;
  const dims: SocrataBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.us.socrata.com 官方 Discovery API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Socrata 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === SOCRATA_CATALOG_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=10000(resultSetSize 目录检索口径,非全集,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,目录元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:Socrata 目录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Socrata官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.us.socrata.com/api/catalog/v1') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.type === 'dataset'
        && x.id.length > 0 && x.domain.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.domain}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Socrata 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'socrata-catalog', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildSocrataSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): SocrataSendJudgePack {
  const c = validateSocrataCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('socrata-catalog catalog sha256 mismatch');
  }
  const baweiInitial = judgeSocrataBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`socrata-catalog bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'socrata-catalog-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionSocrataSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'socrata-catalog', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 10000, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.domain}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { SocrataCatalogCard };

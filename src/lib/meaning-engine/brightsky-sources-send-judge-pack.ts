// 意义引擎第二百零四门 Bright Sky 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m72-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段，totalResults=null 不垫数，实查数组长 251 为抓取口径
// 非稳定全集，样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 lat/lon/height/distance/
// observation_type 明细字段。
import {
  validateBrightskySourcesCatalogCard,
  type BrightskySourcesCatalogCard,
} from './brightsky-sources-catalog-card';
import {
  BRIGHTSKY_SOURCES_ENDPOINT,
  type BrightskySourcesEntry,
} from './brightsky-sources-catalog-draft';
export type BrightskySourcesSendJudgeState = 'pending' | 'ready';
export type BrightskySourcesDimState = 'pass' | 'pending' | 'fail';
export interface BrightskySourcesBaweiDim { dim: string; state: BrightskySourcesDimState; evidence: string; missing: string | null; }
export interface BrightskySourcesBaweiInitialVerdict {
  source: 'brightsky-sources'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: BrightskySourcesBaweiDim[]; verdict: BrightskySourcesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface BrightskySourcesSendJudgePack {
  kind: 'brightsky-sources-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'brightsky-sources'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: BrightskySourcesEntry[]; baweiInitial: BrightskySourcesBaweiInitialVerdict;
}
export function transitionBrightskySourcesSendJudge(
  from: BrightskySourcesSendJudgeState, to: BrightskySourcesSendJudgeState,
): BrightskySourcesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`brightsky-sources sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeBrightskySourcesBaweiInitial(
  card: BrightskySourcesCatalogCard,
): BrightskySourcesBaweiInitialVerdict {
  const c = validateBrightskySourcesCatalogCard(card);
  const e = c.entries;
  const dims: BrightskySourcesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.brightsky.dev 开放 API,DWD 气象站源运营机构归属未核,不拿域名垫数',
      missing: '待补:api.brightsky.dev 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === BRIGHTSKY_SOURCES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(实查251抓取口径非全集总数不垫数、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,api.brightsky.dev 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:api.brightsky.dev 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'BrightSky官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.brightsky.dev') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => typeof x.id === 'number' && x.dwdStationId.length > 0 && x.stationName.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}/${x.dwdStationId}/${x.stationName}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 api.brightsky.dev 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'brightsky-sources', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildBrightskySourcesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): BrightskySourcesSendJudgePack {
  const c = validateBrightskySourcesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('brightsky-sources catalog sha256 mismatch');
  }
  const baweiInitial = judgeBrightskySourcesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`brightsky-sources bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'brightsky-sources-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionBrightskySourcesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'brightsky-sources', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { BrightskySourcesCatalogCard };

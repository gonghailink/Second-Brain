// 意义引擎第二百一十四门 Flathub 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m84-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalHits=3439 为接口热门集合总数口径，per_page=3 是查询量，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 description/icon 明细字段。
import {
  validateFlathubPopularAppsCatalogCard,
  type FlathubPopularAppsCatalogCard,
} from './flathub-popular-apps-catalog-card';
import {
  FLATHUB_POPULAR_APPS_ENDPOINT,
  type FlathubPopularAppsEntry,
} from './flathub-popular-apps-catalog-draft';
export type FlathubPopularAppsSendJudgeState = 'pending' | 'ready';
export type FlathubPopularAppsDimState = 'pass' | 'pending' | 'fail';
export interface FlathubPopularAppsBaweiDim { dim: string; state: FlathubPopularAppsDimState; evidence: string; missing: string | null; }
export interface FlathubPopularAppsBaweiInitialVerdict {
  source: 'flathub-popular-apps'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: FlathubPopularAppsBaweiDim[]; verdict: FlathubPopularAppsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface FlathubPopularAppsSendJudgePack {
  kind: 'flathub-popular-apps-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'flathub-popular-apps'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: FlathubPopularAppsEntry[]; baweiInitial: FlathubPopularAppsBaweiInitialVerdict;
}
export function transitionFlathubPopularAppsSendJudge(
  from: FlathubPopularAppsSendJudgeState, to: FlathubPopularAppsSendJudgeState,
): FlathubPopularAppsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`flathub-popular-apps sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeFlathubPopularAppsBaweiInitial(
  card: FlathubPopularAppsCatalogCard,
): FlathubPopularAppsBaweiInitialVerdict {
  const c = validateFlathubPopularAppsCatalogCard(card);
  const e = c.entries;
  const dims: FlathubPopularAppsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 flathub.org 开放 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Flathub API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === FLATHUB_POPULAR_APPS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=3439(totalHits接口热门集合总数口径、per_page=3查询量、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,Flathub 热门应用目录数据许可与再分发口径未核,不作商用假设',
      missing: '待补:Flathub 热门应用目录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Flathub官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://flathub.org') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.appId.length > 0 && x.name.length > 0 && x.mainCategory.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.appId).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 flathub.org 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'flathub-popular-apps', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildFlathubPopularAppsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): FlathubPopularAppsSendJudgePack {
  const c = validateFlathubPopularAppsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('flathub-popular-apps catalog sha256 mismatch');
  }
  const baweiInitial = judgeFlathubPopularAppsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`flathub-popular-apps bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'flathub-popular-apps-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionFlathubPopularAppsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'flathub-popular-apps', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 3439, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.appId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { FlathubPopularAppsCatalogCard };

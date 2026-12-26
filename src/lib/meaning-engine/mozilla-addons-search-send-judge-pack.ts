// 意义引擎第一百零一门 Mozilla Add-ons 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1f7-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=357 为 count、q=climate&type=extension 查询口径，样本为
// 第一页三条，非全部扩展明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；样本只收
// id/slug/name/type/averageDailyUsers，不收 authors/description/
// current_version/icons。
import {
  validateMozillaAddonsSearchCatalogCard,
  type MozillaAddonsSearchCatalogCard,
} from './mozilla-addons-search-catalog-card';
import {
  MOZILLA_ADDONS_SEARCH_ENDPOINT,
  type MozillaAddonEntry,
} from './mozilla-addons-search-catalog-draft';
export type MozillaAddonsSearchSendJudgeState = 'pending' | 'ready';
export type MozillaAddonsSearchDimState = 'pass' | 'pending' | 'fail';
export interface MozillaAddonsSearchBaweiDim { dim: string; state: MozillaAddonsSearchDimState; evidence: string; missing: string | null; }
export interface MozillaAddonsSearchBaweiInitialVerdict {
  source: 'mozilla-addons-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MozillaAddonsSearchBaweiDim[]; verdict: MozillaAddonsSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MozillaAddonsSearchSendJudgePack {
  kind: 'mozilla-addons-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'mozilla-addons-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: MozillaAddonEntry[]; baweiInitial: MozillaAddonsSearchBaweiInitialVerdict;
}
export function transitionMozillaAddonsSearchSendJudge(
  from: MozillaAddonsSearchSendJudgeState, to: MozillaAddonsSearchSendJudgeState,
): MozillaAddonsSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`mozilla-addons-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMozillaAddonsSearchBaweiInitial(
  card: MozillaAddonsSearchCatalogCard,
): MozillaAddonsSearchBaweiInitialVerdict {
  const c = validateMozillaAddonsSearchCatalogCard(card);
  const e = c.entries;
  const dims: MozillaAddonsSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 addons.mozilla.org 官方 v5 addons search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Mozilla Add-ons 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === MOZILLA_ADDONS_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(count q=climate&type=extension 查询口径,样本第一页三条非全部扩展明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Mozilla Add-ons 扩展目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Mozilla官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://addons.mozilla.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.id) && x.id > 0
        && /^[a-z0-9][a-z0-9-]*$/.test(x.slug) && x.name.length > 0 && x.type === 'extension'
        && Number.isInteger(x.averageDailyUsers) && x.averageDailyUsers >= 0
        && !('authors' in x) && !('description' in x) && !('current_version' in x) && !('icons' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Mozilla Add-ons 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'mozilla-addons-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMozillaAddonsSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MozillaAddonsSearchSendJudgePack {
  const c = validateMozillaAddonsSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('mozilla-addons-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeMozillaAddonsSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`mozilla-addons-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'mozilla-addons-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionMozillaAddonsSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'mozilla-addons-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MozillaAddonsSearchCatalogCard };

// 意义引擎第一百九十一门 MangaDex 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k61-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口 total=96113 漫画集合口径 totalResults=96113 明标、非全部明细，
// 本次实查 3 部、样本前三非全部明细；机构归属未核诚实 pending 不垫数；
// 许可 unchecked 恒 pending，商用不假设；样本不收 altTitles/description/tags 明细。
import {
  validateMangaDexMangaCatalogCard,
  type MangaDexMangaCatalogCard,
} from './mangadex-manga-catalog-card';
import {
  MANGADEX_MANGA_ENDPOINT,
  type MangaDexMangaEntry,
} from './mangadex-manga-catalog-draft';
export type MangaDexMangaSendJudgeState = 'pending' | 'ready';
export type MangaDexMangaDimState = 'pass' | 'pending' | 'fail';
export interface MangaDexMangaBaweiDim { dim: string; state: MangaDexMangaDimState; evidence: string; missing: string | null; }
export interface MangaDexMangaBaweiInitialVerdict {
  source: 'mangadex-manga'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MangaDexMangaBaweiDim[]; verdict: MangaDexMangaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MangaDexMangaSendJudgePack {
  kind: 'mangadex-manga-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'mangadex-manga'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MangaDexMangaEntry[]; baweiInitial: MangaDexMangaBaweiInitialVerdict;
}
export function transitionMangaDexMangaSendJudge(
  from: MangaDexMangaSendJudgeState, to: MangaDexMangaSendJudgeState,
): MangaDexMangaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`mangadex-manga sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMangaDexMangaBaweiInitial(
  card: MangaDexMangaCatalogCard,
): MangaDexMangaBaweiInitialVerdict {
  const c = validateMangaDexMangaCatalogCard(card);
  const e = c.entries;
  const dims: MangaDexMangaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.mangadex.org 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:MangaDex 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === MANGADEX_MANGA_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=96113(接口 total 漫画集合口径明标,本次实查3部、样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,MangaDex 数据许可与再分发口径未核,不作商用假设',
      missing: '待补:MangaDex 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'MangaDex官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.mangadex.org') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id.length > 0 && x.title.length > 0 && x.status.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.title}|${x.status}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 MangaDex 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'mangadex-manga', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMangaDexMangaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MangaDexMangaSendJudgePack {
  const c = validateMangaDexMangaCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('mangadex-manga catalog sha256 mismatch');
  }
  const baweiInitial = judgeMangaDexMangaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`mangadex-manga bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'mangadex-manga-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionMangaDexMangaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'mangadex-manga', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 96113, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MangaDexMangaCatalogCard };

// 意义引擎第二十八门 Cleveland Museum of Art 目录卡→gw/阿拉丁送判包 + 八维初判
// （CMD254·liudi-real-s3aj-1225）只打包待送载荷：route=gw_bus、key=gw_assigned、
// 不直连、delivered 恒 false。totalResults=41906 为 has_image=1 查询口径，非全部馆藏；
// 样本条目无机构字段，机构归属诚实 pending 不拿 openaccess-api.clevelandart.org
// 托管域名垫数；share_license_status=CC0 仅源内字段，许可未核恒 pending，商用不假设。
import {
  validateClevelandArtCatalogCard,
  type ClevelandArtCatalogCard,
} from './cleveland-art-catalog-card';
import {
  CLEVELAND_ART_ENDPOINT,
  type ClevelandArtEntry,
} from './cleveland-art-catalog-draft';
export type ClevelandArtSendJudgeState = 'pending' | 'ready';
export type ClevelandArtDimState = 'pass' | 'pending' | 'fail';
export interface ClevelandArtBaweiDim { dim: string; state: ClevelandArtDimState; evidence: string; missing: string | null; }
export interface ClevelandArtBaweiInitialVerdict {
  source: 'cleveland-museum-of-art'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ClevelandArtBaweiDim[]; verdict: ClevelandArtDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ClevelandArtSendJudgePack {
  kind: 'cleveland-art-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'cleveland-museum-of-art'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ClevelandArtEntry[]; baweiInitial: ClevelandArtBaweiInitialVerdict;
}
export function transitionClevelandArtSendJudge(
  from: ClevelandArtSendJudgeState, to: ClevelandArtSendJudgeState,
): ClevelandArtSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`cleveland-art sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeClevelandArtBaweiInitial(
  card: ClevelandArtCatalogCard,
): ClevelandArtBaweiInitialVerdict {
  const c = validateClevelandArtCatalogCard(card);
  const e = c.entries;
  const dims: ClevelandArtBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目只有 id/登录号/题名/作者/部门,无机构字段,不拿 openaccess-api.clevelandart.org 托管域名垫数',
      missing: '待补:Cleveland Museum of Art 机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CLEVELAND_ART_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(has_image=1口径非全部馆藏)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '样本 share_license_status=CC0 仅源内字段,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:Cleveland Open Access 许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Cleveland官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://openaccess-api.clevelandart.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.shareLicenseStatus === 'CC0') ? 'pass' : 'fail',
      evidence: `accessions=${e.map(x => x.accessionNumber).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读条目原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'cleveland-museum-of-art', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildClevelandArtSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ClevelandArtSendJudgePack {
  const c = validateClevelandArtCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('cleveland-art catalog sha256 mismatch');
  }
  const baweiInitial = judgeClevelandArtBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`cleveland-art bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'cleveland-art-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionClevelandArtSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'cleveland-museum-of-art', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.accessionNumber) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ClevelandArtCatalogCard };

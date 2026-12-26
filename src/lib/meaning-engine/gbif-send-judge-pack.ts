// 意义引擎第八门 GBIF 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2n-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 逐条许可不一（CC BY/CC0/CC BY-NC），许可维恒 pending，不冒充商用可。
import {
  validateGbifCatalogCard, type GbifCatalogCard,
} from './gbif-catalog-card';
import { GBIF_ENDPOINT, type GbifOccurrenceEntry } from './gbif-catalog-draft';
export type GbifSendJudgeState = 'pending' | 'ready';
export type GbifDimState = 'pass' | 'pending' | 'fail';
export interface GbifBaweiDim { dim: string; state: GbifDimState; evidence: string; missing: string | null; }
export interface GbifBaweiInitialVerdict {
  source: 'gbif-occurrence'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GbifBaweiDim[]; verdict: GbifDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GbifSendJudgePack {
  kind: 'gbif-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'gbif-occurrence'; door: 'official-open-api'; endpoint: string;
    query: string; fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryIds: string[]; };
  entries: GbifOccurrenceEntry[]; baweiInitial: GbifBaweiInitialVerdict;
}
export function transitionGbifSendJudge(from: GbifSendJudgeState, to: GbifSendJudgeState): GbifSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`gbif sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGbifBaweiInitial(card: GbifCatalogCard): GbifBaweiInitialVerdict {
  const c = validateGbifCatalogCard(card);
  const e = c.entries;
  const dims: GbifBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.every(x => x.eventDate.startsWith(String(x.year))) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} eventDates=${e.map(x => x.eventDate).join(',')}`, missing: null },
    { dim: '机构归属', state: e.every(x => /^[0-9a-f-]{36}$/.test(x.datasetKey) && x.country !== '') ? 'pass' : 'fail',
      evidence: `datasetKeys=${e.map(x => x.datasetKey).join(',')} countries=${e.map(x => x.country).join(',')}`, missing: null },
    { dim: '可复现', state: c.endpoint === GBIF_ENDPOINT && c.totalResultsScope.includes('query-scoped') ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} query=${c.query} auth=${c.auth} totalResults=${c.totalResults} scope=query-scoped`, missing: null },
    { dim: '许可', state: 'pending',
      evidence: `逐条许可不一:${e.map(x => x.license).join(',')};含 CC BY-NC 非商用,不冒充商用可`,
      missing: '待补:逐条许可商用口径核查(CC BY-NC 涉商用停报掌舵人)' },
    { dim: 'GBIF官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.gbif.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.year === 2026
        && x.decimalLatitude >= -90 && x.decimalLatitude <= 90
        && x.decimalLongitude >= -180 && x.decimalLongitude <= 180) ? 'pass' : 'fail',
      evidence: `query=${c.query} kingdoms=${e.map(x => x.kingdom).join(',')} ids=${e.map(x => x.id).join(',')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读出现记录原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'gbif-occurrence', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGbifSendJudgePack(card: unknown, opts?: { expectedSha256?: string }): GbifSendJudgePack {
  const c = validateGbifCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) throw new Error('gbif catalog sha256 mismatch');
  const baweiInitial = judgeGbifBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') throw new Error(`gbif bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  return { kind: 'gbif-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus', keyIssuer: 'gw_assigned',
    directConnection: false, delivered: false,
    sendJudge: transitionGbifSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'gbif-occurrence', door: 'official-open-api', endpoint: c.endpoint,
      query: c.query, fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryIds: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GbifCatalogCard };

// 意义引擎第十九门 NASA 影像库目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6aa-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=1522 为查询 total_hits 命中口径，非全库馆藏；机构归属 pass 有据——
// 三条 center（JSC/HQ）真在样本内，不垫数；许可未核恒 pending，商用不假设。
import {
  validateNasaImagesCatalogCard,
  type NasaImagesCatalogCard,
} from './nasa-images-catalog-card';
import {
  NASA_IMAGES_ENDPOINT,
  type NasaImagesEntry,
} from './nasa-images-catalog-draft';
export type NasaSendJudgeState = 'pending' | 'ready';
export type NasaDimState = 'pass' | 'pending' | 'fail';
export interface NasaBaweiDim { dim: string; state: NasaDimState; evidence: string; missing: string | null; }
export interface NasaBaweiInitialVerdict {
  source: 'nasa-images'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: NasaBaweiDim[]; verdict: NasaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface NasaSendJudgePack {
  kind: 'nasa-images-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'nasa-images'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: NasaImagesEntry[]; baweiInitial: NasaBaweiInitialVerdict;
}
export function transitionNasaSendJudge(
  from: NasaSendJudgeState, to: NasaSendJudgeState,
): NasaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`nasa sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeNasaBaweiInitial(
  card: NasaImagesCatalogCard,
): NasaBaweiInitialVerdict {
  const c = validateNasaImagesCatalogCard(card);
  const e = c.entries;
  const dims: NasaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: e.length === 3 && e.every(x => !Number.isNaN(Date.parse(x.dateCreated))) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt} dateCreated=${e.map(x => x.dateCreated).join(',')}`, missing: null },
    { dim: '机构归属', state: e.length === 3 && e.every(x => !!x.center) ? 'pass' : 'fail',
      evidence: `centers=${e.map(x => x.center).join(',')} 真在样本内`, missing: null },
    { dim: '可复现', state: c.endpoint === NASA_IMAGES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(查询total_hits口径非全库馆藏)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,无再分发/商用许可核查,不冒充商用可',
      missing: '待补:NASA 影像许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NASA官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://images-api.nasa.gov/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.title.includes('Apollo 11') && x.mediaType === 'image') ? 'pass' : 'fail',
      evidence: `titles=${e.map(x => x.title).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读影像原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'nasa-images', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildNasaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): NasaSendJudgePack {
  const c = validateNasaImagesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('nasa catalog sha256 mismatch');
  }
  const baweiInitial = judgeNasaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`nasa bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'nasa-images-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionNasaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'nasa-images', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.nasaId) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { NasaImagesCatalogCard };

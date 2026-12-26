// 意义引擎第一百二十七门 Studio Ghibli 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3i5-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数，totalResults=null 诚实不垫数，样本为 films?limit=3
// 返回前三条，非全部影片明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可 unchecked 恒 pending，商用不假设；
// 样本只收 id/title/director/releaseYear/runningTimeMinutes/rtScore。
import {
  validateGhibliFilmsCatalogCard,
  type GhibliFilmsCatalogCard,
} from './ghibli-films-catalog-card';
import {
  GHIBLI_FILMS_ENDPOINT,
  type GhibliFilmEntry,
} from './ghibli-films-catalog-draft';
export type GhibliFilmsSendJudgeState = 'pending' | 'ready';
export type GhibliFilmsDimState = 'pass' | 'pending' | 'fail';
export interface GhibliFilmsBaweiDim { dim: string; state: GhibliFilmsDimState; evidence: string; missing: string | null; }
export interface GhibliFilmsBaweiInitialVerdict {
  source: 'ghibli-films'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GhibliFilmsBaweiDim[]; verdict: GhibliFilmsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GhibliFilmsSendJudgePack {
  kind: 'ghibli-films-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ghibli-films'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: GhibliFilmEntry[]; baweiInitial: GhibliFilmsBaweiInitialVerdict;
}
export function transitionGhibliFilmsSendJudge(
  from: GhibliFilmsSendJudgeState, to: GhibliFilmsSendJudgeState,
): GhibliFilmsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ghibli-films sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGhibliFilmsBaweiInitial(
  card: GhibliFilmsCatalogCard,
): GhibliFilmsBaweiInitialVerdict {
  const c = validateGhibliFilmsCatalogCard(card);
  const e = c.entries;
  const dims: GhibliFilmsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 ghibliapi.vercel.app films,运营机构归属未核,不拿域名垫数',
      missing: '待补:Studio Ghibli API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === GHIBLI_FILMS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Studio Ghibli 影片目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Ghibli官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://ghibliapi.vercel.app/films') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.title.length > 0 && x.director.length > 0
        && x.releaseYear > 0 && x.runningTimeMinutes > 0 && x.rtScore > 0 && x.rtScore <= 100) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}:${x.title}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Studio Ghibli 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ghibli-films', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGhibliFilmsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): GhibliFilmsSendJudgePack {
  const c = validateGhibliFilmsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ghibli-films catalog sha256 mismatch');
  }
  const baweiInitial = judgeGhibliFilmsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ghibli-films bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ghibli-films-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionGhibliFilmsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ghibli-films', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.id}:${x.title}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GhibliFilmsCatalogCard };

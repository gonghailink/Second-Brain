// 意义引擎第一百七十三门 NASA 系外行星目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m30-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数 totalResults=null 不垫数，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收轨道/质量/半径等明细列。
import {
  validateExoplanetArchivePsCatalogCard,
  type ExoplanetArchivePsCatalogCard,
} from './exoplanet-archive-ps-catalog-card';
import {
  EXOPLANET_ARCHIVE_PS_ENDPOINT,
  type ExoplanetArchivePsEntry,
} from './exoplanet-archive-ps-catalog-draft';
export type ExoplanetArchivePsSendJudgeState = 'pending' | 'ready';
export type ExoplanetArchivePsDimState = 'pass' | 'pending' | 'fail';
export interface ExoplanetArchivePsBaweiDim { dim: string; state: ExoplanetArchivePsDimState; evidence: string; missing: string | null; }
export interface ExoplanetArchivePsBaweiInitialVerdict {
  source: 'exoplanet-archive-ps'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ExoplanetArchivePsBaweiDim[]; verdict: ExoplanetArchivePsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ExoplanetArchivePsSendJudgePack {
  kind: 'exoplanet-archive-ps-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'exoplanet-archive-ps'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ExoplanetArchivePsEntry[]; baweiInitial: ExoplanetArchivePsBaweiInitialVerdict;
}
export function transitionExoplanetArchivePsSendJudge(
  from: ExoplanetArchivePsSendJudgeState, to: ExoplanetArchivePsSendJudgeState,
): ExoplanetArchivePsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`exoplanet-archive-ps sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeExoplanetArchivePsBaweiInitial(
  card: ExoplanetArchivePsCatalogCard,
): ExoplanetArchivePsBaweiInitialVerdict {
  const c = validateExoplanetArchivePsCatalogCard(card);
  const e = c.entries;
  const dims: ExoplanetArchivePsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 exoplanetarchive.ipac.caltech.edu 官方 TAP 服务,运营机构归属未核,不拿域名垫数',
      missing: '待补:NASA Exoplanet Archive 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === EXOPLANET_ARCHIVE_PS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 TAP 服务,ps 表数据许可/再分发口径未核,不作商用假设',
      missing: '待补:NASA Exoplanet Archive ps 表数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'NASA系外行星档案官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://exoplanetarchive.ipac.caltech.edu/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.plName.length > 0
        && x.hostname.length > 0 && Number.isInteger(x.discYear)) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.plName}:${x.hostname}:${x.discYear}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 NASA 系外行星档案原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'exoplanet-archive-ps', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildExoplanetArchivePsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ExoplanetArchivePsSendJudgePack {
  const c = validateExoplanetArchivePsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('exoplanet-archive-ps catalog sha256 mismatch');
  }
  const baweiInitial = judgeExoplanetArchivePsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`exoplanet-archive-ps bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'exoplanet-archive-ps-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionExoplanetArchivePsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'exoplanet-archive-ps', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.plName}:${x.hostname}:${x.discYear}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ExoplanetArchivePsCatalogCard };

// 意义引擎第一百三十六门 IMF 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6k2-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数 totalResults=null 不垫数，样本前三项非全部指标明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本只收 code/label/unit/dataset/source，不收 description/last-modified。
import {
  validateImfIndicatorsCatalogCard,
  type ImfIndicatorsCatalogCard,
} from './imf-indicators-catalog-card';
import {
  IMF_INDICATORS_ENDPOINT,
  type ImfIndicatorEntry,
} from './imf-indicators-catalog-draft';
export type ImfIndicatorsSendJudgeState = 'pending' | 'ready';
export type ImfIndicatorsDimState = 'pass' | 'pending' | 'fail';
export interface ImfIndicatorsBaweiDim { dim: string; state: ImfIndicatorsDimState; evidence: string; missing: string | null; }
export interface ImfIndicatorsBaweiInitialVerdict {
  source: 'imf-indicators'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: ImfIndicatorsBaweiDim[]; verdict: ImfIndicatorsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface ImfIndicatorsSendJudgePack {
  kind: 'imf-indicators-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'imf-indicators'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: ImfIndicatorEntry[]; baweiInitial: ImfIndicatorsBaweiInitialVerdict;
}
export function transitionImfIndicatorsSendJudge(
  from: ImfIndicatorsSendJudgeState, to: ImfIndicatorsSendJudgeState,
): ImfIndicatorsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`imf-indicators sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeImfIndicatorsBaweiInitial(
  card: ImfIndicatorsCatalogCard,
): ImfIndicatorsBaweiInitialVerdict {
  const c = validateImfIndicatorsCatalogCard(card);
  const e = c.entries;
  const dims: ImfIndicatorsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 imf.org DataMapper 官方指标目录,运营机构归属未核,不拿域名垫数',
      missing: '待补:IMF DataMapper 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === IMF_INDICATORS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数不垫数,样本前三项非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:IMF DataMapper 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'IMF官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.imf.org/external/datamapper/api/v1/indicators') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.code.length > 0 && x.label.length > 0
        && x.unit.length > 0 && x.dataset.length > 0 && x.source.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.code}:${x.dataset}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 IMF 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'imf-indicators', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildImfIndicatorsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): ImfIndicatorsSendJudgePack {
  const c = validateImfIndicatorsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('imf-indicators catalog sha256 mismatch');
  }
  const baweiInitial = judgeImfIndicatorsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`imf-indicators bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'imf-indicators-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionImfIndicatorsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'imf-indicators', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.code}:${x.dataset}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { ImfIndicatorsCatalogCard };

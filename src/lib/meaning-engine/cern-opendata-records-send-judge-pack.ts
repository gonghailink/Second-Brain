// 意义引擎第八十门 CERN Open Data 记录目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2c3-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=82446 为 hits.total records 目录口径，样本为第一页三条，
// 非全部记录明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设。
import {
  validateCernOpendataCatalogCard,
  type CernOpendataCatalogCard,
} from './cern-opendata-records-catalog-card';
import {
  CERN_OPENDATA_ENDPOINT,
  type CernOpendataEntry,
} from './cern-opendata-records-catalog-draft';
export type CernOpendataSendJudgeState = 'pending' | 'ready';
export type CernOpendataDimState = 'pass' | 'pending' | 'fail';
export interface CernOpendataBaweiDim { dim: string; state: CernOpendataDimState; evidence: string; missing: string | null; }
export interface CernOpendataBaweiInitialVerdict {
  source: 'cern-opendata-records'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CernOpendataBaweiDim[]; verdict: CernOpendataDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CernOpendataSendJudgePack {
  kind: 'cern-opendata-records-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'cern-opendata-records'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CernOpendataEntry[]; baweiInitial: CernOpendataBaweiInitialVerdict;
}
export function transitionCernOpendataSendJudge(
  from: CernOpendataSendJudgeState, to: CernOpendataSendJudgeState,
): CernOpendataSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`cern-opendata sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCernOpendataBaweiInitial(
  card: CernOpendataCatalogCard,
): CernOpendataBaweiInitialVerdict {
  const c = validateCernOpendataCatalogCard(card);
  const e = c.entries;
  const dims: CernOpendataBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 opendata.cern.ch 官方 records API,运营机构归属未核,不拿域名垫数',
      missing: '待补:CERN Open Data 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CERN_OPENDATA_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(hits.total records 目录口径,样本第一页三条非全部记录明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 JSON,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:CERN Open Data 记录数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'CERN官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://opendata.cern.ch/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9]+$/.test(x.recid)
        && !!x.title && !!x.typePrimary && !!x.experiment && !!x.datePublished) ? 'pass' : 'fail',
      evidence: `recids=${e.map(x => x.recid).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 CERN 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'cern-opendata-records', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCernOpendataSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CernOpendataSendJudgePack {
  const c = validateCernOpendataCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('cern-opendata catalog sha256 mismatch');
  }
  const baweiInitial = judgeCernOpendataBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`cern-opendata bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'cern-opendata-records-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCernOpendataSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'cern-opendata-records', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.recid) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CernOpendataCatalogCard };

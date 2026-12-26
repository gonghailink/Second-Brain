// 意义引擎第五十二门 GLEIF 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2bf-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=3540294 为 meta.pagination.total LEI 记录总数口径，样本为第一页三条，
// 非全部 LEI 明细；样本条目无法人注册机构归属字段，GLEIF 运营机构归属未核
// 诚实 pending 不垫数；许可未核恒 pending，商用不假设。
import {
  validateGleifCatalogCard,
  type GleifCatalogCard,
} from './gleif-lei-records-catalog-card';
import {
  GLEIF_ENDPOINT,
  type GleifEntry,
} from './gleif-lei-records-catalog-draft';
export type GleifSendJudgeState = 'pending' | 'ready';
export type GleifDimState = 'pass' | 'pending' | 'fail';
export interface GleifBaweiDim { dim: string; state: GleifDimState; evidence: string; missing: string | null; }
export interface GleifBaweiInitialVerdict {
  source: 'gleif-lei-records'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: GleifBaweiDim[]; verdict: GleifDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface GleifSendJudgePack {
  kind: 'gleif-lei-records-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'gleif-lei-records'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: GleifEntry[]; baweiInitial: GleifBaweiInitialVerdict;
}
export function transitionGleifSendJudge(
  from: GleifSendJudgeState, to: GleifSendJudgeState,
): GleifSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`gleif sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeGleifBaweiInitial(
  card: GleifCatalogCard,
): GleifBaweiInitialVerdict {
  const c = validateGleifCatalogCard(card);
  const e = c.entries;
  const dims: GleifBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目无法人注册机构归属字段;不拿 api.gleif.org 托管域名垫数',
      missing: '待补:GLEIF 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === GLEIF_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(meta.pagination.total LEI 记录总数口径,样本第一页三条非全部 LEI 明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,LEI 数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:GLEIF LEI 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'GLEIF官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.gleif.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9A-Z]{18}[0-9]{2}$/.test(x.lei)
        && !!x.legalName && /^[A-Z]{2}$/.test(x.jurisdiction)
        && x.entityStatus === 'ACTIVE' && x.registrationStatus === 'ISSUED') ? 'pass' : 'fail',
      evidence: `leis=${e.map(x => `${x.lei}(${x.jurisdiction} ${x.category})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 LEI 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'gleif-lei-records', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildGleifSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): GleifSendJudgePack {
  const c = validateGleifCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('gleif catalog sha256 mismatch');
  }
  const baweiInitial = judgeGleifBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`gleif bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'gleif-lei-records-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionGleifSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'gleif-lei-records', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.lei) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { GleifCatalogCard };

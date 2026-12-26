// 意义引擎第一百八十二门 KEGG 人类通路目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s6k49-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口未给总数字段 totalResults=null 不垫数，实查返回 373 行通路
// (list/pathway/hsa 口径、非 KEGG 全集)，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，
// 商用不假设；样本不收通路图/基因/化合物明细。
import {
  validateKeggPathwayHsaCatalogCard,
  type KeggPathwayHsaCatalogCard,
} from './kegg-pathway-hsa-catalog-card';
import {
  KEGG_PATHWAY_HSA_ENDPOINT,
  type KeggPathwayHsaEntry,
} from './kegg-pathway-hsa-catalog-draft';
export type KeggPathwayHsaSendJudgeState = 'pending' | 'ready';
export type KeggPathwayHsaDimState = 'pass' | 'pending' | 'fail';
export interface KeggPathwayHsaBaweiDim { dim: string; state: KeggPathwayHsaDimState; evidence: string; missing: string | null; }
export interface KeggPathwayHsaBaweiInitialVerdict {
  source: 'kegg-pathway-hsa'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: KeggPathwayHsaBaweiDim[]; verdict: KeggPathwayHsaDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface KeggPathwayHsaSendJudgePack {
  kind: 'kegg-pathway-hsa-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'kegg-pathway-hsa'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: null; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: KeggPathwayHsaEntry[]; baweiInitial: KeggPathwayHsaBaweiInitialVerdict;
}
export function transitionKeggPathwayHsaSendJudge(
  from: KeggPathwayHsaSendJudgeState, to: KeggPathwayHsaSendJudgeState,
): KeggPathwayHsaSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`kegg-pathway-hsa sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeKeggPathwayHsaBaweiInitial(
  card: KeggPathwayHsaCatalogCard,
): KeggPathwayHsaBaweiInitialVerdict {
  const c = validateKeggPathwayHsaCatalogCard(card);
  const e = c.entries;
  const dims: KeggPathwayHsaBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 rest.kegg.jp KEGG 官方 REST,运营机构归属未核,不拿域名垫数',
      missing: '待补:KEGG 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === KEGG_PATHWAY_HSA_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=null(接口未给总数字段不垫数,实查 373 行 list/pathway/hsa 口径、非 KEGG 全集,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙开放 API,KEGG 数据许可/再分发口径未核,不作商用假设',
      missing: '待补:KEGG 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'KEGG官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://rest.kegg.jp/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^hsa[0-9]+$/.test(x.id) && x.name.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.id}|${x.name}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 KEGG 人类通路原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'kegg-pathway-hsa', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildKeggPathwayHsaSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): KeggPathwayHsaSendJudgePack {
  const c = validateKeggPathwayHsaCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('kegg-pathway-hsa catalog sha256 mismatch');
  }
  const baweiInitial = judgeKeggPathwayHsaBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`kegg-pathway-hsa bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'kegg-pathway-hsa-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionKeggPathwayHsaSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'kegg-pathway-hsa', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: null, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { KeggPathwayHsaCatalogCard };

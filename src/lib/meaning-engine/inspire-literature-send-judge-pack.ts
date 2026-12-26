// 意义引擎第五十八门 INSPIRE 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s2bn-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=118 为 hits.total、q=title:climate 查询口径，样本为第一页三条，
// 非全部 INSPIRE 文献明细；样本条目无 INSPIRE 运营机构归属字段，机构归属未核
// 诚实 pending 不垫数；许可未核恒 pending，商用不假设；样本不收作者。
import {
  validateInspireLiteratureCatalogCard,
  type InspireLiteratureCatalogCard,
} from './inspire-literature-catalog-card';
import {
  INSPIRE_LITERATURE_ENDPOINT,
  type InspireLiteratureEntry,
} from './inspire-literature-catalog-draft';
export type InspireSendJudgeState = 'pending' | 'ready';
export type InspireDimState = 'pass' | 'pending' | 'fail';
export interface InspireBaweiDim { dim: string; state: InspireDimState; evidence: string; missing: string | null; }
export interface InspireBaweiInitialVerdict {
  source: 'inspire-literature'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: InspireBaweiDim[]; verdict: InspireDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface InspireSendJudgePack {
  kind: 'inspire-literature-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'inspire-literature'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: InspireLiteratureEntry[]; baweiInitial: InspireBaweiInitialVerdict;
}
export function transitionInspireSendJudge(
  from: InspireSendJudgeState, to: InspireSendJudgeState,
): InspireSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`inspire-literature sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeInspireBaweiInitial(
  card: InspireLiteratureCatalogCard,
): InspireBaweiInitialVerdict {
  const c = validateInspireLiteratureCatalogCard(card);
  const e = c.entries;
  const dims: InspireBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目无 INSPIRE 运营机构归属字段;不拿 inspirehep.net 托管域名垫数',
      missing: '待补:INSPIRE 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === INSPIRE_LITERATURE_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(hits.total q=title:climate 查询口径,样本第一页三条非全部 INSPIRE 文献明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,INSPIRE 文献元数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:INSPIRE 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'INSPIRE官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://inspirehep.net/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9]+$/.test(x.id)
        && Number.isInteger(x.controlNumber) && x.controlNumber > 0
        && !!x.title && Number.isInteger(x.year) && x.year > 0
        && !!x.documentType
        && x.doi.startsWith('10.')
        && !('author' in x) && !('authors' in x)) ? 'pass' : 'fail',
      evidence: `literatureIds=${e.map(x => `${x.id}(${x.year} ${x.documentType})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 INSPIRE 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'inspire-literature', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildInspireSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): InspireSendJudgePack {
  const c = validateInspireLiteratureCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('inspire-literature catalog sha256 mismatch');
  }
  const baweiInitial = judgeInspireBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`inspire-literature bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'inspire-literature-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionInspireSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'inspire-literature', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { InspireLiteratureCatalogCard };

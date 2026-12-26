// 意义引擎第五十九门 PaleobiologyDB 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6bs-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=710 为 records_found、base_name=Canis 查询口径，样本为第一页
// 三条，非全部化石产出明细；样本条目无 Paleobiology Database 运营机构归属
// 字段，机构归属未核诚实 pending 不垫数；许可未核恒 pending，商用不假设；
// 样本不收采集者与文献个人字段。
import {
  validatePaleobiodbOccurrencesCatalogCard,
  type PaleobiodbOccurrencesCatalogCard,
} from './paleobiodb-occurrences-catalog-card';
import {
  PALEOBIODB_OCCURRENCES_ENDPOINT,
  type PaleobiodbOccurrenceEntry,
} from './paleobiodb-occurrences-catalog-draft';
export type PaleobiodbSendJudgeState = 'pending' | 'ready';
export type PaleobiodbDimState = 'pass' | 'pending' | 'fail';
export interface PaleobiodbBaweiDim { dim: string; state: PaleobiodbDimState; evidence: string; missing: string | null; }
export interface PaleobiodbBaweiInitialVerdict {
  source: 'paleobiodb-occurrences'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: PaleobiodbBaweiDim[]; verdict: PaleobiodbDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface PaleobiodbSendJudgePack {
  kind: 'paleobiodb-occurrences-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'paleobiodb-occurrences'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: PaleobiodbOccurrenceEntry[]; baweiInitial: PaleobiodbBaweiInitialVerdict;
}
export function transitionPaleobiodbSendJudge(
  from: PaleobiodbSendJudgeState, to: PaleobiodbSendJudgeState,
): PaleobiodbSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`paleobiodb-occurrences sendJudge transition not allowed: ${from}->${to}`);
}
export function judgePaleobiodbBaweiInitial(
  card: PaleobiodbOccurrencesCatalogCard,
): PaleobiodbBaweiInitialVerdict {
  const c = validatePaleobiodbOccurrencesCatalogCard(card);
  const e = c.entries;
  const dims: PaleobiodbBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目无 Paleobiology Database 运营机构归属字段;不拿 paleobiodb.org 托管域名垫数',
      missing: '待补:Paleobiology Database 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === PALEOBIODB_OCCURRENCES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(records_found base_name=Canis 查询口径,样本第一页三条非全部化石产出明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,Paleobiology Database 化石产出数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:Paleobiology Database 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'PaleobiologyDB官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://paleobiodb.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^occ:[0-9]+$/.test(x.id)
        && !!x.taxonName && !!x.identifiedName
        && Number.isInteger(x.rank) && x.rank > 0
        && !!x.earlyInterval
        && x.earlyAgeMa >= x.lateAgeMa && x.lateAgeMa >= 0
        && !('collector' in x) && !('reference' in x)) ? 'pass' : 'fail',
      evidence: `occurrenceIds=${e.map(x => `${x.id}(${x.taxonName} ${x.earlyInterval})`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 PaleobiologyDB 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'paleobiodb-occurrences', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildPaleobiodbSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): PaleobiodbSendJudgePack {
  const c = validatePaleobiodbOccurrencesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('paleobiodb-occurrences catalog sha256 mismatch');
  }
  const baweiInitial = judgePaleobiodbBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`paleobiodb-occurrences bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'paleobiodb-occurrences-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionPaleobiodbSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'paleobiodb-occurrences', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { PaleobiodbOccurrencesCatalogCard };

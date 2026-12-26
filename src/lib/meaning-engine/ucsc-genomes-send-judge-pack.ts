// 意义引擎第一百六十三门 UCSC 基因组装配目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s2m21-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=239 明标响应 ucscGenomes 映射计数口径，样本前三条非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 nibPath/defaultPos/htmlPath/sourceName/orderKey/description。
import {
  validateUcscGenomesCatalogCard,
  type UcscGenomesCatalogCard,
} from './ucsc-genomes-catalog-card';
import {
  UCSC_GENOMES_ENDPOINT,
  type UcscGenomeEntry,
} from './ucsc-genomes-catalog-draft';
export type UcscGenomesSendJudgeState = 'pending' | 'ready';
export type UcscGenomesDimState = 'pass' | 'pending' | 'fail';
export interface UcscGenomesBaweiDim { dim: string; state: UcscGenomesDimState; evidence: string; missing: string | null; }
export interface UcscGenomesBaweiInitialVerdict {
  source: 'ucsc-genomes'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: UcscGenomesBaweiDim[]; verdict: UcscGenomesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface UcscGenomesSendJudgePack {
  kind: 'ucsc-genomes-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ucsc-genomes'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: UcscGenomeEntry[]; baweiInitial: UcscGenomesBaweiInitialVerdict;
}
export function transitionUcscGenomesSendJudge(
  from: UcscGenomesSendJudgeState, to: UcscGenomesSendJudgeState,
): UcscGenomesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ucsc-genomes sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeUcscGenomesBaweiInitial(
  card: UcscGenomesCatalogCard,
): UcscGenomesBaweiInitialVerdict {
  const c = validateUcscGenomesCatalogCard(card);
  const e = c.entries;
  const dims: UcscGenomesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 api.genome.ucsc.edu 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:UCSC Genome Browser 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === UCSC_GENOMES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(响应 ucscGenomes 映射计数口径,样本前三条非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,基因组装配目录元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:UCSC 基因组装配目录元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'UCSC官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.genome.ucsc.edu/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.assembly.length > 0
        && x.organism.length > 0 && x.scientificName.length > 0 && x.taxId > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => `${x.assembly}:${x.organism}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 UCSC Genome Browser API 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ucsc-genomes', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildUcscGenomesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): UcscGenomesSendJudgePack {
  const c = validateUcscGenomesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ucsc-genomes catalog sha256 mismatch');
  }
  const baweiInitial = judgeUcscGenomesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ucsc-genomes bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ucsc-genomes-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionUcscGenomesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ucsc-genomes', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults as number, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.assembly}:${x.organism}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { UcscGenomesCatalogCard };

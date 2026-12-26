// 意义引擎第六十四门 Ensembl 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1bw-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=356 为 info/species species 数组长度、物种清单口径，样本为
// 前三条，非全部物种明细展开；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可未核恒 pending，商用不假设；
// 样本不收 aliases/groups 长表。
import {
  validateEnsemblSpeciesCatalogCard,
  type EnsemblSpeciesCatalogCard,
} from './ensembl-species-catalog-card';
import {
  ENSEMBL_SPECIES_ENDPOINT,
  type EnsemblSpeciesEntry,
} from './ensembl-species-catalog-draft';
export type EnsemblSendJudgeState = 'pending' | 'ready';
export type EnsemblDimState = 'pass' | 'pending' | 'fail';
export interface EnsemblBaweiDim { dim: string; state: EnsemblDimState; evidence: string; missing: string | null; }
export interface EnsemblBaweiInitialVerdict {
  source: 'ensembl-species'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: EnsemblBaweiDim[]; verdict: EnsemblDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface EnsemblSendJudgePack {
  kind: 'ensembl-species-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'ensembl-species'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: EnsemblSpeciesEntry[]; baweiInitial: EnsemblBaweiInitialVerdict;
}
export function transitionEnsemblSendJudge(
  from: EnsemblSendJudgeState, to: EnsemblSendJudgeState,
): EnsemblSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`ensembl-species sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeEnsemblBaweiInitial(
  card: EnsemblSpeciesCatalogCard,
): EnsemblBaweiInitialVerdict {
  const c = validateEnsemblSpeciesCatalogCard(card);
  const e = c.entries;
  const dims: EnsemblBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 rest.ensembl.org 官方 REST API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Ensembl REST API 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === ENSEMBL_SPECIES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(info/species 数组长度清单口径,样本前三条非全部物种明细展开)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,Ensembl 物种清单再分发/商用许可未核,不冒充商用可',
      missing: '待补:Ensembl 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Ensembl官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://rest.ensembl.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9_]+$/.test(x.name)
        && !!x.displayName && !!x.assembly
        && /^[0-9]+$/.test(x.taxonId)
        && !!x.division && Number.isInteger(x.release) && x.release > 0
        && !('aliases' in x) && !('groups' in x)) ? 'pass' : 'fail',
      evidence: `speciesNames=${e.map(x => x.name).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Ensembl 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'ensembl-species', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildEnsemblSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): EnsemblSendJudgePack {
  const c = validateEnsemblSpeciesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('ensembl-species catalog sha256 mismatch');
  }
  const baweiInitial = judgeEnsemblBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`ensembl-species bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'ensembl-species-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionEnsemblSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'ensembl-species', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.name) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { EnsemblSpeciesCatalogCard };

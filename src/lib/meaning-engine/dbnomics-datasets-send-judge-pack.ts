// 意义引擎第六十门 DBnomics 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1bs-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=329 为 results.num_found、search q=climate 查询口径，样本为
// 第一页三条，非全部 DBnomics 数据集明细；样本条目 provider 为 Eurostat/OECD，
// DBnomics 平台运营机构归属未核诚实 pending 不垫数；许可未核恒 pending，
// 商用不假设；样本不收 description 长文。
import {
  validateDbnomicsDatasetsCatalogCard,
  type DbnomicsDatasetsCatalogCard,
} from './dbnomics-datasets-catalog-card';
import {
  DBNOMICS_DATASETS_ENDPOINT,
  type DbnomicsDatasetEntry,
} from './dbnomics-datasets-catalog-draft';
export type DbnomicsSendJudgeState = 'pending' | 'ready';
export type DbnomicsDimState = 'pass' | 'pending' | 'fail';
export interface DbnomicsBaweiDim { dim: string; state: DbnomicsDimState; evidence: string; missing: string | null; }
export interface DbnomicsBaweiInitialVerdict {
  source: 'dbnomics-datasets'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DbnomicsBaweiDim[]; verdict: DbnomicsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DbnomicsSendJudgePack {
  kind: 'dbnomics-datasets-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'dbnomics-datasets'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DbnomicsDatasetEntry[]; baweiInitial: DbnomicsBaweiInitialVerdict;
}
export function transitionDbnomicsSendJudge(
  from: DbnomicsSendJudgeState, to: DbnomicsSendJudgeState,
): DbnomicsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`dbnomics-datasets sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDbnomicsBaweiInitial(
  card: DbnomicsDatasetsCatalogCard,
): DbnomicsBaweiInitialVerdict {
  const c = validateDbnomicsDatasetsCatalogCard(card);
  const e = c.entries;
  const dims: DbnomicsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本条目 provider 为 Eurostat/OECD;DBnomics 平台运营机构归属未核,不拿 provider 垫数',
      missing: '待补:DBnomics 平台运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DBNOMICS_DATASETS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(results.num_found search q=climate 查询口径,样本第一页三条非全部 DBnomics 数据集明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,DBnomics 聚合数据集再分发/商用许可未核(各 provider 许可可能不同),不冒充商用可',
      missing: '待补:DBnomics 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'DBnomics官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.db.nomics.world/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[A-Za-z0-9_@.\-]+$/.test(x.code)
        && !!x.name
        && /^[A-Za-z0-9_@.\-]+$/.test(x.providerCode)
        && !!x.providerName
        && Number.isInteger(x.nbSeries) && x.nbSeries >= 0
        && Number.isInteger(x.nbMatchingSeries) && x.nbMatchingSeries >= 0
        && !('description' in x)) ? 'pass' : 'fail',
      evidence: `datasetKeys=${e.map(x => `${x.providerCode}/${x.code}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 DBnomics 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'dbnomics-datasets', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDbnomicsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DbnomicsSendJudgePack {
  const c = validateDbnomicsDatasetsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('dbnomics-datasets catalog sha256 mismatch');
  }
  const baweiInitial = judgeDbnomicsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`dbnomics-datasets bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'dbnomics-datasets-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionDbnomicsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'dbnomics-datasets', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => `${x.providerCode}/${x.code}`) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DbnomicsDatasetsCatalogCard };

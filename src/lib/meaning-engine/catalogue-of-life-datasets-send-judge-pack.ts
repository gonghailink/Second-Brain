// 意义引擎第六十三门 Catalogue of Life 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s3bh-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=65722 为 total、数据集注册表总数口径，样本为第一页三条，
// 非全部数据集明细；Catalogue of Life 运营机构归属未核诚实 pending 不垫数；
// 许可未核恒 pending，商用不假设；样本不收 publisher 邮箱与地址。
import {
  validateCatalogueOfLifeDatasetsCatalogCard,
  type CatalogueOfLifeDatasetsCatalogCard,
} from './catalogue-of-life-datasets-catalog-card';
import {
  CATALOGUE_OF_LIFE_DATASETS_ENDPOINT,
  type CatalogueOfLifeDatasetEntry,
} from './catalogue-of-life-datasets-catalog-draft';
export type CatalogueOfLifeSendJudgeState = 'pending' | 'ready';
export type CatalogueOfLifeDimState = 'pass' | 'pending' | 'fail';
export interface CatalogueOfLifeBaweiDim { dim: string; state: CatalogueOfLifeDimState; evidence: string; missing: string | null; }
export interface CatalogueOfLifeBaweiInitialVerdict {
  source: 'catalogue-of-life-datasets'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CatalogueOfLifeBaweiDim[]; verdict: CatalogueOfLifeDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CatalogueOfLifeSendJudgePack {
  kind: 'catalogue-of-life-datasets-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'catalogue-of-life-datasets'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: number[]; };
  entries: CatalogueOfLifeDatasetEntry[]; baweiInitial: CatalogueOfLifeBaweiInitialVerdict;
}
export function transitionCatalogueOfLifeSendJudge(
  from: CatalogueOfLifeSendJudgeState, to: CatalogueOfLifeSendJudgeState,
): CatalogueOfLifeSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`catalogue-of-life-datasets sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCatalogueOfLifeBaweiInitial(
  card: CatalogueOfLifeDatasetsCatalogCard,
): CatalogueOfLifeBaweiInitialVerdict {
  const c = validateCatalogueOfLifeDatasetsCatalogCard(card);
  const e = c.entries;
  const dims: CatalogueOfLifeBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: '样本只收数据集 key/title/alias 等字段,Catalogue of Life 平台运营机构归属未核,不拿数据集标题垫数',
      missing: '待补:Catalogue of Life 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CATALOGUE_OF_LIFE_DATASETS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(total 数据集注册表总数口径,样本第一页三条非全部数据集明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,Catalogue of Life 数据集注册表再分发/商用许可未核(各数据集许可可能不同),不冒充商用可',
      missing: '待补:Catalogue of Life 数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'CatalogueOfLife官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://api.catalogueoflife.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => Number.isInteger(x.key) && x.key > 0
        && !!x.title && !!x.alias && !!x.type && !!x.origin && !!x.version
        && Number.isInteger(x.size) && x.size >= 0
        && !('publisher' in x) && !('email' in x) && !('address' in x)) ? 'pass' : 'fail',
      evidence: `datasetKeys=${e.map(x => `${x.key}:${x.alias}`).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Catalogue of Life 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'catalogue-of-life-datasets', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCatalogueOfLifeSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CatalogueOfLifeSendJudgePack {
  const c = validateCatalogueOfLifeDatasetsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('catalogue-of-life-datasets catalog sha256 mismatch');
  }
  const baweiInitial = judgeCatalogueOfLifeBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`catalogue-of-life-datasets bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'catalogue-of-life-datasets-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCatalogueOfLifeSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'catalogue-of-life-datasets', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.key) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CatalogueOfLifeDatasetsCatalogCard };

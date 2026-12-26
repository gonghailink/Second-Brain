// 意义引擎第一百六十九门 data.gouv.fr 目录卡→gw/阿拉丁送判包 + 八维初判
// (CMD254·liudi-real-s1m25-1225)
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// 接口明示 total=78317，明标数据集目录查询口径，样本前三非全部明细；
// 机构归属未核诚实 pending 不垫数；许可 unchecked 恒 pending，商用不假设；
// 样本不收 description/contact_points/resources/organization。
import {
  validateDataGouvFrDatasetsCatalogCard,
  type DataGouvFrDatasetsCatalogCard,
} from './datagouvfr-datasets-catalog-card';
import {
  DATAGOUVFR_DATASETS_ENDPOINT,
  type DataGouvFrDatasetsEntry,
} from './datagouvfr-datasets-catalog-draft';
export type DataGouvFrDatasetsSendJudgeState = 'pending' | 'ready';
export type DataGouvFrDatasetsDimState = 'pass' | 'pending' | 'fail';
export interface DataGouvFrDatasetsBaweiDim { dim: string; state: DataGouvFrDatasetsDimState; evidence: string; missing: string | null; }
export interface DataGouvFrDatasetsBaweiInitialVerdict {
  source: 'datagouvfr-datasets'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DataGouvFrDatasetsBaweiDim[]; verdict: DataGouvFrDatasetsDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DataGouvFrDatasetsSendJudgePack {
  kind: 'datagouvfr-datasets-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  license: 'unchecked'; commercialAssumed: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'datagouvfr-datasets'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DataGouvFrDatasetsEntry[]; baweiInitial: DataGouvFrDatasetsBaweiInitialVerdict;
}
export function transitionDataGouvFrDatasetsSendJudge(
  from: DataGouvFrDatasetsSendJudgeState, to: DataGouvFrDatasetsSendJudgeState,
): DataGouvFrDatasetsSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`datagouvfr-datasets sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDataGouvFrDatasetsBaweiInitial(
  card: DataGouvFrDatasetsCatalogCard,
): DataGouvFrDatasetsBaweiInitialVerdict {
  const c = validateDataGouvFrDatasetsCatalogCard(card);
  const e = c.entries;
  const dims: DataGouvFrDatasetsBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 www.data.gouv.fr 官方 API,运营机构归属未核,不拿域名垫数',
      missing: '待补:data.gouv.fr 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DATAGOUVFR_DATASETS_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=78317(数据集目录查询口径,样本前三非全部明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: 'license=unchecked;目录卡只登记无钥匙 API,data.gouv.fr 数据集目录元数据许可/再分发口径未核,不作商用假设',
      missing: '待补:data.gouv.fr 数据集目录元数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'data.gouv.fr官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://www.data.gouv.fr/api/1/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.slug.length > 0 && x.title.length > 0) ? 'pass' : 'fail',
      evidence: `entries=${e.map(x => x.slug).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 data.gouv.fr 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'datagouvfr-datasets', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDataGouvFrDatasetsSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DataGouvFrDatasetsSendJudgePack {
  const c = validateDataGouvFrDatasetsCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('datagouvfr-datasets catalog sha256 mismatch');
  }
  const baweiInitial = judgeDataGouvFrDatasetsBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`datagouvfr-datasets bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'datagouvfr-datasets-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    license: 'unchecked', commercialAssumed: false,
    sendJudge: transitionDataGouvFrDatasetsSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'datagouvfr-datasets', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: 78317, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DataGouvFrDatasetsCatalogCard };

// 意义引擎第九十八门 Canada 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s1f3-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=2912 为 result.count、q=climate 查询口径，样本为第一页三条，
// 非全部加拿大开放数据集明细；机构归属未核诚实 pending 不垫数（不拿
// endpoint 域名垫机构核查）；许可未核恒 pending（样本 license_id 仅原样
// 登记不作商用结论），商用不假设；样本不收 author_email/maintainer/
// 资源链接/描述。
import {
  validateCanadaOpenDataPackagesCatalogCard,
  type CanadaOpenDataPackagesCatalogCard,
} from './canada-open-data-packages-catalog-card';
import {
  CANADA_OPEN_DATA_PACKAGES_ENDPOINT,
  type CanadaOpenDataPackageEntry,
} from './canada-open-data-packages-catalog-draft';
export type CanadaOpenDataPackagesSendJudgeState = 'pending' | 'ready';
export type CanadaOpenDataPackagesDimState = 'pass' | 'pending' | 'fail';
export interface CanadaOpenDataPackagesBaweiDim { dim: string; state: CanadaOpenDataPackagesDimState; evidence: string; missing: string | null; }
export interface CanadaOpenDataPackagesBaweiInitialVerdict {
  source: 'canada-open-data-packages'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: CanadaOpenDataPackagesBaweiDim[]; verdict: CanadaOpenDataPackagesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface CanadaOpenDataPackagesSendJudgePack {
  kind: 'canada-open-data-packages-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'canada-open-data-packages'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: CanadaOpenDataPackageEntry[]; baweiInitial: CanadaOpenDataPackagesBaweiInitialVerdict;
}
export function transitionCanadaOpenDataPackagesSendJudge(
  from: CanadaOpenDataPackagesSendJudgeState, to: CanadaOpenDataPackagesSendJudgeState,
): CanadaOpenDataPackagesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`canada-open-data-packages sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeCanadaOpenDataPackagesBaweiInitial(
  card: CanadaOpenDataPackagesCatalogCard,
): CanadaOpenDataPackagesBaweiInitialVerdict {
  const c = validateCanadaOpenDataPackagesCatalogCard(card);
  const e = c.entries;
  const dims: CanadaOpenDataPackagesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 open.canada.ca 官方 CKAN package_search API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Canada Open Government 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === CANADA_OPEN_DATA_PACKAGES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(result.count q=climate 查询口径,样本第一页三条非全部加拿大开放数据集明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API 与样本 license_id 原样,许可/再分发口径未核,不作商用假设',
      missing: '待补:Canada Open Government 数据集许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Canada官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://open.canada.ca/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[0-9a-f-]{36}$/.test(x.id)
        && x.title.length > 0 && !Number.isNaN(Date.parse(x.metadataModified))
        && x.licenseId.length > 0 && x.organizationName.length > 0
        && !('author_email' in x) && !('maintainer' in x) && !('resources' in x) && !('notes' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Canada 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'canada-open-data-packages', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildCanadaOpenDataPackagesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): CanadaOpenDataPackagesSendJudgePack {
  const c = validateCanadaOpenDataPackagesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('canada-open-data-packages catalog sha256 mismatch');
  }
  const baweiInitial = judgeCanadaOpenDataPackagesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`canada-open-data-packages bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'canada-open-data-packages-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionCanadaOpenDataPackagesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'canada-open-data-packages', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { CanadaOpenDataPackagesCatalogCard };

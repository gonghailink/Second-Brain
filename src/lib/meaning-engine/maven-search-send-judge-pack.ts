// 意义引擎第一百零六门 Maven 目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6g6-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=126 为 numFound、q=weather 查询口径，样本为第一页三条，
// 非全部包明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设；样本只收
// id/groupId/artifactId/latestVersion/packaging/versionCount/repositoryId，
// 不收 text/ec/timestamp。
import {
  validateMavenSearchCatalogCard,
  type MavenSearchCatalogCard,
} from './maven-search-catalog-card';
import {
  MAVEN_SEARCH_ENDPOINT,
  type MavenSearchEntry,
} from './maven-search-catalog-draft';
export type MavenSearchSendJudgeState = 'pending' | 'ready';
export type MavenSearchDimState = 'pass' | 'pending' | 'fail';
export interface MavenSearchBaweiDim { dim: string; state: MavenSearchDimState; evidence: string; missing: string | null; }
export interface MavenSearchBaweiInitialVerdict {
  source: 'maven-search'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: MavenSearchBaweiDim[]; verdict: MavenSearchDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface MavenSearchSendJudgePack {
  kind: 'maven-search-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'maven-search'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: MavenSearchEntry[]; baweiInitial: MavenSearchBaweiInitialVerdict;
}
export function transitionMavenSearchSendJudge(
  from: MavenSearchSendJudgeState, to: MavenSearchSendJudgeState,
): MavenSearchSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`maven-search sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeMavenSearchBaweiInitial(
  card: MavenSearchCatalogCard,
): MavenSearchBaweiInitialVerdict {
  const c = validateMavenSearchCatalogCard(card);
  const e = c.entries;
  const dims: MavenSearchBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 search.maven.org 官方 solrsearch API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Maven Central 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === MAVEN_SEARCH_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(numFound q=weather 查询口径,样本第一页三条非全部包明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 API,许可/再分发口径未核,不作商用假设',
      missing: '待补:Maven Central 包检索目录许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'Maven官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://search.maven.org/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => x.id === `${x.groupId}:${x.artifactId}`
        && x.latestVersion.length > 0 && x.packaging.length > 0
        && Number.isInteger(x.versionCount) && x.versionCount > 0
        && x.repositoryId.length > 0
        && !('text' in x) && !('ec' in x) && !('timestamp' in x)) ? 'pass' : 'fail',
      evidence: `ids=${e.map(x => x.id).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Maven 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'maven-search', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildMavenSearchSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): MavenSearchSendJudgePack {
  const c = validateMavenSearchCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('maven-search catalog sha256 mismatch');
  }
  const baweiInitial = judgeMavenSearchBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`maven-search bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'maven-search-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionMavenSearchSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'maven-search', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.id) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { MavenSearchCatalogCard };

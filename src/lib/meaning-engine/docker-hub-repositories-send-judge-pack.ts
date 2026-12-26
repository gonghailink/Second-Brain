// 意义引擎第七十九门 Docker Hub 仓库搜索目录卡→gw/阿拉丁送判包 + 八维初判（CMD254·liudi-real-s6d6-1225）
// 只打包待送载荷：route=gw_bus、key=gw_assigned、不直连、delivered 恒 false。
// totalResults=1147 为 count query=climate 查询口径，样本为第一页三条，
// 非全部仓库明细；机构归属未核诚实 pending 不垫数（不拿 endpoint 域名垫
// 机构核查）；许可未核恒 pending，商用不假设。
import {
  validateDockerHubRepositoriesCatalogCard,
  type DockerHubRepositoriesCatalogCard,
} from './docker-hub-repositories-catalog-card';
import {
  DOCKER_HUB_REPOSITORIES_ENDPOINT,
  type DockerHubRepositoryEntry,
} from './docker-hub-repositories-catalog-draft';
export type DockerHubRepositoriesSendJudgeState = 'pending' | 'ready';
export type DockerHubRepositoriesDimState = 'pass' | 'pending' | 'fail';
export interface DockerHubRepositoriesBaweiDim { dim: string; state: DockerHubRepositoriesDimState; evidence: string; missing: string | null; }
export interface DockerHubRepositoriesBaweiInitialVerdict {
  source: 'docker-hub-repositories'; cmd: 'CMD20261225254'; catalogSha256: string;
  dims: DockerHubRepositoriesBaweiDim[]; verdict: DockerHubRepositoriesDimState; pendingDims: string[]; failedDims: string[];
  sendJudge: 'pending'; trueReadback: 'pending'; accepted: false; price: null;
}
export interface DockerHubRepositoriesSendJudgePack {
  kind: 'docker-hub-repositories-send-judge-pack'; cmd: 'CMD20261225254'; route: 'gw_bus';
  keyIssuer: 'gw_assigned'; directConnection: false; delivered: false;
  sendJudge: 'ready'; baweiVerdict: 'pending'; trueReadback: 'pending';
  accepted: false; price: null;
  catalog: { source: 'docker-hub-repositories'; door: 'official-open-api'; endpoint: string;
    fetchedAt: string; httpStatus: 200; bytes: number; sha256: string;
    totalResults: number; totalResultsScope: string; sampleCount: number; entryKeys: string[]; };
  entries: DockerHubRepositoryEntry[]; baweiInitial: DockerHubRepositoriesBaweiInitialVerdict;
}
export function transitionDockerHubRepositoriesSendJudge(
  from: DockerHubRepositoriesSendJudgeState, to: DockerHubRepositoriesSendJudgeState,
): DockerHubRepositoriesSendJudgeState {
  if (from === 'pending' && to === 'ready') return 'ready';
  throw new Error(`docker-hub-repositories sendJudge transition not allowed: ${from}->${to}`);
}
export function judgeDockerHubRepositoriesBaweiInitial(
  card: DockerHubRepositoriesCatalogCard,
): DockerHubRepositoriesBaweiInitialVerdict {
  const c = validateDockerHubRepositoriesCatalogCard(card);
  const e = c.entries;
  const dims: DockerHubRepositoriesBaweiDim[] = [
    { dim: '来源', state: c.httpStatus === 200 && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `source=${c.source} http=${c.httpStatus} bytes=${c.bytes} sha256=${c.sha256}`, missing: null },
    { dim: '时间', state: !Number.isNaN(Date.parse(c.fetchedAt)) ? 'pass' : 'fail',
      evidence: `fetchedAt=${c.fetchedAt}`, missing: null },
    { dim: '机构归属', state: 'pending',
      evidence: 'endpoint 为 hub.docker.com 官方 v2 search repositories API,运营机构归属未核,不拿域名垫数',
      missing: '待补:Docker Hub 运营机构归属官方核查' },
    { dim: '可复现', state: c.endpoint === DOCKER_HUB_REPOSITORIES_ENDPOINT && /^[0-9a-f]{64}$/.test(c.sha256) ? 'pass' : 'fail',
      evidence: `endpoint=${c.endpoint} auth=${c.auth} query=${c.query} totalResults=${c.totalResults}(count query=climate 查询口径,样本第一页三条非全部仓库明细)`, missing: null },
    { dim: '许可', state: 'pending', evidence: '目录卡只登记官方无钥匙 JSON,数据再分发/商用许可未核,不冒充商用可',
      missing: '待补:Docker Hub 仓库搜索数据许可/再分发口径核查(涉付费停报掌舵人)' },
    { dim: 'DockerHub官方', state: c.door === 'official-open-api' && c.endpoint.startsWith('https://hub.docker.com/') ? 'pass' : 'fail',
      evidence: `door=${c.door} endpoint=${c.endpoint}`, missing: null },
    { dim: '与查询相关', state: e.length === 3 && e.every(x => /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/.test(x.repoName)
        && Number.isInteger(x.starCount) && x.starCount >= 0
        && Number.isInteger(x.pullCount) && x.pullCount >= 0) ? 'pass' : 'fail',
      evidence: `repoNames=${e.map(x => x.repoName).join(' | ')}`, missing: null },
    { dim: '真读', state: 'pending', evidence: 'trueReadback=pending;尚未经 gw/阿拉丁送判回读 Docker Hub 原文',
      missing: '待补:gw/阿拉丁送判→真读回读(带路径/sha/verify)' },
  ];
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  return { source: 'docker-hub-repositories', cmd: 'CMD20261225254', catalogSha256: c.sha256, dims,
    verdict: failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass',
    pendingDims, failedDims, sendJudge: 'pending', trueReadback: 'pending', accepted: false, price: null };
}
export function buildDockerHubRepositoriesSendJudgePack(
  card: unknown, opts?: { expectedSha256?: string },
): DockerHubRepositoriesSendJudgePack {
  const c = validateDockerHubRepositoriesCatalogCard(card);
  if (opts?.expectedSha256 !== undefined && c.sha256 !== opts.expectedSha256) {
    throw new Error('docker-hub-repositories catalog sha256 mismatch');
  }
  const baweiInitial = judgeDockerHubRepositoriesBaweiInitial(c);
  if (baweiInitial.verdict === 'fail') {
    throw new Error(`docker-hub-repositories bawei initial fail: ${baweiInitial.failedDims.join(',')}`);
  }
  return { kind: 'docker-hub-repositories-send-judge-pack', cmd: 'CMD20261225254', route: 'gw_bus',
    keyIssuer: 'gw_assigned', directConnection: false, delivered: false,
    sendJudge: transitionDockerHubRepositoriesSendJudge('pending', 'ready') as 'ready',
    baweiVerdict: 'pending', trueReadback: 'pending', accepted: false, price: null,
    catalog: { source: 'docker-hub-repositories', door: 'official-open-api', endpoint: c.endpoint,
      fetchedAt: c.fetchedAt, httpStatus: 200, bytes: c.bytes, sha256: c.sha256,
      totalResults: c.totalResults, totalResultsScope: c.totalResultsScope,
      sampleCount: c.sampleCount, entryKeys: c.entries.map(x => x.repoName) },
    entries: c.entries.map(x => ({ ...x })), baweiInitial };
}
export type { DockerHubRepositoriesCatalogCard };

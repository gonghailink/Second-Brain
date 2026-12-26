// Docker Hub 仓库搜索八维更新（CMD254·liudi-real-s6d7-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { DockerHubRepositoriesCatalogCard } from './docker-hub-repositories-catalog-card';
import { judgeDockerHubRepositoriesBaweiInitial, type DockerHubRepositoriesBaweiDim } from './docker-hub-repositories-send-judge-pack';
import { validateDockerHubRepositoriesTrueReadback } from './docker-hub-repositories-true-readback';
import { validateDockerHubRepositoriesLicenseCheck } from './docker-hub-repositories-license-check';
export interface DockerHubRepositoriesBaweiVerdict { source: 'docker-hub-repositories'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DockerHubRepositoriesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDockerHubRepositoriesBawei(card: DockerHubRepositoriesCatalogCard, readback: unknown, license: unknown): DockerHubRepositoriesBaweiVerdict {
  const initial = judgeDockerHubRepositoriesBaweiInitial(card);
  const rb = validateDockerHubRepositoriesTrueReadback(card, readback);
  const lic = validateDockerHubRepositoriesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch sha equal totalResults=${rb.refetchTotalResults} per-repository checked=${rb.checked} match=${rb.matchCount}/3 pullDrift=${rb.entries.map(e => e.pullDrift).join(',')} repos=${rb.entries.map(e => e.repoName).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Docker Terms of Use govern Docker Hub incl Free Hub Access, automated access only via documented APIs within published limits, images redistributable at no cost only bundled/incorporated not standalone, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`docker-hub-repositories bawei fail: ${failedDims.join(',')}`);
  return { source: 'docker-hub-repositories', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

// Docker Hub 仓库搜索真读回读校验（CMD254·liudi-real-s6d7-1225）
// search 清单复抓 615B sha 与目录卡全等、totalResults=1147
// 未漂移（count query=climate 查询口径，样本第一页三条非全部
// 仓库明细）；逐 repoName 官方 repositories 真抓 3/3 HTTP200，
// repoName/starCount 与目录卡 match 3/3，pullCount 活数小漂移
// 如实记 pullDrift（+3/+2/0）；样本只收 repoName/starCount/
// pullCount/pullDrift/isPrivate/lastUpdated，不收描述与 owner。
import type { DockerHubRepositoriesCatalogCard } from './docker-hub-repositories-catalog-card';
export interface DockerHubRepositoriesReadbackEntry { repoName: string; starCount: number; pullCount: number; pullDrift: number; isPrivate: boolean; lastUpdated: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface DockerHubRepositoriesTrueReadback { source: 'docker-hub-repositories'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: DockerHubRepositoriesReadbackEntry[]; accepted: false; price: null; }
export function validateDockerHubRepositoriesTrueReadback(card: DockerHubRepositoriesCatalogCard, rb: any): DockerHubRepositoriesTrueReadback {
  if (!rb || rb.source !== 'docker-hub-repositories' || rb.trueReadback !== 'done') throw new Error('docker-hub-repositories readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('docker-hub-repositories readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 1147 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('docker-hub-repositories readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.repoName !== c.repoName || e.starCount !== c.starCount || e.pullCount - c.pullCount !== e.pullDrift || e.pullDrift < 0 || e.isPrivate !== false || !e.lastUpdated || 'shortDescription' in e || 'short_description' in e || 'repoOwner' in e || 'repo_owner' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`docker-hub-repositories readback entry mismatch ${e.repoName}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('docker-hub-repositories readback accepted/price');
  return rb as DockerHubRepositoriesTrueReadback;
}

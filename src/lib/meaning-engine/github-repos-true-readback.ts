// GitHub 仓库真读回读校验（CMD254·liudi-real-s3ao-1225）
// 逐 fullName 官方 GET api.github.com/repos/{fullName} 3/3 HTTP200，
// 身份字段 id/fullName/language/licenseSpdx match 3/3；
// stargazersCount 活数漂移 morluto/rea 509817→509818 (+1) 诚实记录。
// 首抓 openclaw 403 API rate limit exceeded，重试 200。
import type { GithubReposCatalogCard } from './github-repos-catalog-card';
import type { GithubRepoEntry } from './github-repos-catalog-draft';
export interface GithubReposReadbackEntry extends GithubRepoEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; catalogStargazersCount: number; starsDrift: number; }
export interface GithubReposTrueReadback { source: 'github-repos'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: GithubReposReadbackEntry[]; accepted: false; price: null; }
export function validateGithubReposTrueReadback(card: GithubReposCatalogCard, rb: any): GithubReposTrueReadback {
  if (!rb || rb.source !== 'github-repos' || rb.trueReadback !== 'done') throw new Error('github-repos readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('github-repos readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('github-repos readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.fullName !== c.fullName || e.language !== c.language || e.licenseSpdx !== c.licenseSpdx || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`github-repos readback entry mismatch ${e.fullName}`);
    if (e.catalogStargazersCount !== c.stargazersCount || e.starsDrift !== e.stargazersCount - c.stargazersCount || Math.abs(e.starsDrift) > 1000) throw new Error(`github-repos readback stars drift ${e.fullName}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('github-repos readback accepted/price');
  return rb as GithubReposTrueReadback;
}

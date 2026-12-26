// GitLab 公开项目真读回读校验（CMD254·liudi-real-s3k18-1225）
// 复抓官方端点 api/v4/projects per_page=3 order_by=created_at
// sort=asc visibility=public，HTTP200 2698B sha 与目录卡全等
// 无漂移，身份 id/name/pathWithNamespace/visibility/createdAt/
// starCount/forksCount match 3/3；响应头无 x-total，
// totalResults=null 不垫数，公开项目口径非全部项目。
import type { GitlabCatalogCard } from './gitlab-projects-catalog-card';
export interface GitlabReadbackEntry { id: number; name: string; pathWithNamespace: string; visibility: string; createdAt: string; starCount: number; forksCount: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface GitlabTrueReadback { source: 'gitlab-projects'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: GitlabReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateGitlabTrueReadback(card: GitlabCatalogCard, rb: any): GitlabTrueReadback {
  if (!rb || rb.source !== 'gitlab-projects' || rb.trueReadback !== 'done') throw new Error('gitlab readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('gitlab readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 2698 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('gitlab readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.pathWithNamespace !== c.pathWithNamespace || e.visibility !== c.visibility || e.createdAt !== c.createdAt || e.starCount !== c.starCount || e.forksCount !== c.forksCount || Object.keys(e).length !== 11 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`gitlab readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('not all GitLab projects')) throw new Error('gitlab readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('gitlab readback accepted/price');
  return rb as GitlabTrueReadback;
}

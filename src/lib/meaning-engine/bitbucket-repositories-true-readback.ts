// Bitbucket 公开仓库目录真读回读校验（CMD254·liudi-real-s2m26-1225）
// 复抓官方 API 2.0/repositories/atlassian?pagelen=3，HTTP200
// 9664B，sha 与目录卡全等无漂移；身份 fullName/slug/language
// match 3/3。接口 size=406 明标 atlassian 工作区公开仓库口径、
// 非 Bitbucket 全集，样本前三非全部明细，不收
// description/links/owner/website。
import type { BitbucketRepositoriesCatalogCard } from './bitbucket-repositories-catalog-card';
export interface BitbucketRepositoriesReadbackEntry { fullName: string; slug: string; language: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface BitbucketRepositoriesTrueReadback { source: 'bitbucket-repositories'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 406; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: BitbucketRepositoriesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateBitbucketRepositoriesTrueReadback(card: BitbucketRepositoriesCatalogCard, rb: any): BitbucketRepositoriesTrueReadback {
  if (!rb || rb.source !== 'bitbucket-repositories' || rb.trueReadback !== 'done') throw new Error('bitbucket-repositories readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('bitbucket-repositories readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 406 || rb.refetchBytes !== 9664 || rb.refetchSha256 !== '6aae7da8b57a75cf7de3ddcdd8691ac4f768238b63ec794fad77041964e1a7a7' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('bitbucket-repositories readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.fullName !== c.fullName || e.slug !== c.slug || e.language !== c.language || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`bitbucket-repositories readback entry mismatch ${e.fullName}`);
  });
  if (!String(rb.note).includes('size=406') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not Bitbucket whole set')) throw new Error('bitbucket-repositories readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('bitbucket-repositories readback accepted/price');
  return rb as BitbucketRepositoriesTrueReadback;
}

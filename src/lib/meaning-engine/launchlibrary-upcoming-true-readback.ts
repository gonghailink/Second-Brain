// Launch Library 2 即将发射真读回读校验（CMD254·liudi-real-s1m6-1225）
// 复抓官方端点 /2.2.0/launch/upcoming/?limit=3&mode=list
// HTTP200 3218B sha 与目录卡全等无漂移，身份
// id/name/net/lspName/location/status match 3/3；接口明示
// count=470 upcoming 发射目录口径；样本不收 image/url/mission。
import type { LaunchLibraryCatalogCard } from './launchlibrary-upcoming-catalog-card';
export interface LaunchLibraryReadbackEntry { id: string; name: string; net: string; lspName: string; location: string; status: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface LaunchLibraryTrueReadback { source: 'launchlibrary-upcoming'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: LaunchLibraryReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateLaunchLibraryTrueReadback(card: LaunchLibraryCatalogCard, rb: any): LaunchLibraryTrueReadback {
  if (!rb || rb.source !== 'launchlibrary-upcoming' || rb.trueReadback !== 'done') throw new Error('launchlibrary readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('launchlibrary readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 470 || rb.refetchTotalResults !== card.totalResults || rb.refetchBytes !== 3218 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('launchlibrary readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.net !== c.net || e.lspName !== c.lspName || e.location !== c.location || e.status !== c.status || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`launchlibrary readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('match 3/3') || !String(rb.note).includes('count=470')) throw new Error('launchlibrary readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('launchlibrary readback accepted/price');
  return rb as LaunchLibraryTrueReadback;
}

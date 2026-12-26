// Flathub 热门应用目录 真读回读校验（CMD254·liudi-real-s2m85-1225）
// 复抓 flathub.org/api/v2/collection/popular?page=1&per_page=3
// HTTP200 4654B 与目录卡同哈希无漂移，appId/name/mainCategory match 3/3。
// refetchTotalResults=3439 为 totalHits 热门集合总数口径，
// per_page=3 查询量样本前三非全部明细，不收 description/icon 明细。
import type { FlathubPopularAppsCatalogCard } from './flathub-popular-apps-catalog-card';
export interface FlathubPopularAppsReadbackEntry { appId: string; httpStatus: number; match: boolean; }
export interface FlathubPopularAppsTrueReadback { source: 'flathub-popular-apps'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: FlathubPopularAppsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateFlathubPopularAppsTrueReadback(card: FlathubPopularAppsCatalogCard, rb: any): FlathubPopularAppsTrueReadback {
  if (!rb || rb.source !== 'flathub-popular-apps' || rb.trueReadback !== 'done') throw new Error('flathub-popular-apps readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('flathub-popular-apps readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 3439 || rb.refetchBytes !== 4654 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('flathub-popular-apps readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.appId !== c.appId || Object.keys(e).length !== 3 || e.match !== true || e.httpStatus !== 200) throw new Error(`flathub-popular-apps readback entry mismatch ${e.appId}`);
  });
  if (!String(rb.note).includes('identical to catalog') || !String(rb.note).includes('totalHits') || !String(rb.note).includes('description/icon detail excluded')) throw new Error('flathub-popular-apps readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('flathub-popular-apps readback accepted/price');
  return rb as FlathubPopularAppsTrueReadback;
}

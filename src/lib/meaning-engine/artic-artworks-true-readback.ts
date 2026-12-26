// Art Institute of Chicago 藏品目录 真读回读校验（CMD254·liudi-real-s2m81-1225）
// 复抓 api.artic.edu artworks?limit=3&fields=id,title,artist_title
// 经浏览器抓取 HTTP200 内容与目录卡全等 1037B 同哈希无漂移
// （本席直抓 403 留痕不绕行），id/title/artistTitle match 3/3。
// refetchTotalResults=133668 为 pagination.total 藏品总数口径，
// limit=3 查询量样本前三非全部明细，不收 description/image 明细。
import type { ArticArtworksCatalogCard } from './artic-artworks-catalog-card';
export interface ArticArtworksReadbackEntry { id: number; httpStatus: number; match: boolean; }
export interface ArticArtworksTrueReadback { source: 'artic-artworks'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ArticArtworksReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateArticArtworksTrueReadback(card: ArticArtworksCatalogCard, rb: any): ArticArtworksTrueReadback {
  if (!rb || rb.source !== 'artic-artworks' || rb.trueReadback !== 'done') throw new Error('artic-artworks readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('artic-artworks readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 133668 || rb.refetchBytes !== 1037 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('artic-artworks readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || Object.keys(e).length !== 3 || e.match !== true || e.httpStatus !== 200) throw new Error(`artic-artworks readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('identical to catalog') || !String(rb.note).includes('pagination.total') || !String(rb.note).includes('description/image detail excluded') || !String(rb.note).includes('403')) throw new Error('artic-artworks readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('artic-artworks readback accepted/price');
  return rb as ArticArtworksTrueReadback;
}

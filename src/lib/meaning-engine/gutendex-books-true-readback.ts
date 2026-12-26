// Gutendex 书目检索真读回读校验（CMD254·liudi-real-s1e5-1225）
// 清单复抓 58883B sha 与目录卡全等、totalResults=24 未漂移
// （count search=climate 查询口径，样本第一页三条非全部明细）；
// 逐 id 官方 /books/?ids=37968,73975,50653 复抓 HTTP200 7275B，
// id/title/downloadCount/languages/copyright/mediaType 与目录卡
// match 3/3；单书 /books/{id} 端点探针超时如实登记未绕；
// 样本不收作者/主题/格式链接。
import type { GutendexCatalogCard } from './gutendex-books-catalog-card';
export interface GutendexReadbackEntry { id: number; title: string; downloadCount: number; languages: string[]; copyright: boolean; mediaType: string; httpStatus: number; match: boolean; }
export interface GutendexTrueReadback { source: 'gutendex-books'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; idsRefetchBytes: number; idsRefetchSha256: string; trueReadback: 'done'; entries: GutendexReadbackEntry[]; accepted: false; price: null; }
export function validateGutendexTrueReadback(card: GutendexCatalogCard, rb: any): GutendexTrueReadback {
  if (!rb || rb.source !== 'gutendex-books' || rb.trueReadback !== 'done') throw new Error('gutendex-books readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('gutendex-books readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 24 || !(rb.idsRefetchBytes > 0) || !/^[0-9a-f]{64}$/.test(rb.idsRefetchSha256) || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('gutendex-books readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.downloadCount !== c.downloadCount || JSON.stringify(e.languages) !== JSON.stringify(c.languages) || e.copyright !== c.copyright || e.mediaType !== c.mediaType || 'authors' in e || 'subjects' in e || 'formats' in e || e.match !== true || e.httpStatus !== 200) throw new Error(`gutendex-books readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('gutendex-books readback accepted/price');
  return rb as GutendexTrueReadback;
}

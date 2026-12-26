// YGOPRODeck 卡牌目录 真读回读校验（CMD254·liudi-real-s6k90-1225）
// 复抓 db.ygoprodeck.com api/v7/cardinfo.php?num=3&offset=0
// HTTP200 5665B，sha256 与目录卡全等无漂移，
// id/name/type match 3/3，meta.total_rows=14752 为接口
// 卡牌总数口径，num=3 为查询量、样本前三非全部明细，
// 不收 desc/card_images/card_prices 明细。
import type { YgoprodeckCardsCatalogCard } from './ygoprodeck-cards-catalog-card';
export interface YgoprodeckCardsReadbackEntry { id: number; name: string; type: string; httpStatus: number; match: boolean; }
export interface YgoprodeckCardsTrueReadback { source: 'ygoprodeck-cards'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: YgoprodeckCardsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateYgoprodeckCardsTrueReadback(card: YgoprodeckCardsCatalogCard, rb: any): YgoprodeckCardsTrueReadback {
  if (!rb || rb.source !== 'ygoprodeck-cards' || rb.trueReadback !== 'done') throw new Error('ygoprodeck-cards readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ygoprodeck-cards readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 14752 || rb.refetchBytes !== 5665 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ygoprodeck-cards readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.type !== c.type || Object.keys(e).length !== 5 || e.match !== true || e.httpStatus !== 200) throw new Error(`ygoprodeck-cards readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('meta.total_rows=14752') || !String(rb.note).includes('num=3 is query caliber') || !String(rb.note).includes('id/name/type only') || !String(rb.note).includes('identical to catalog')) throw new Error('ygoprodeck-cards readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('ygoprodeck-cards readback accepted/price');
  return rb as YgoprodeckCardsTrueReadback;
}

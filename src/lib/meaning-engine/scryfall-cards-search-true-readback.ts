// Scryfall 卡牌检索真读回读校验（CMD254·liudi-real-s3d8-1225）
// 清单复抓 927308B sha 与目录卡全等、totalResults=287 未漂移
// （total_cards、q=dragon&unique=cards 查询口径，样本第一页
// 前三条非全部匹配卡明细）；逐 id 官方 /cards/{id} 真抓
// 3/3 HTTP200，id/name/set/rarity/typeLine/manaCost 与目录卡
// match 3/3；样本不收 oracle 文本/价格/图片 URI/合法性/画师。
import type { ScryfallCardsSearchCatalogCard } from './scryfall-cards-search-catalog-card';
export interface ScryfallCardsSearchReadbackEntry { id: string; name: string; set: string; rarity: string; typeLine: string; manaCost: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ScryfallCardsSearchTrueReadback { source: 'scryfall-cards-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: ScryfallCardsSearchReadbackEntry[]; accepted: false; price: null; }
export function validateScryfallCardsSearchTrueReadback(card: ScryfallCardsSearchCatalogCard, rb: any): ScryfallCardsSearchTrueReadback {
  if (!rb || rb.source !== 'scryfall-cards-search' || rb.trueReadback !== 'done') throw new Error('scryfall-cards-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('scryfall-cards-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 287 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('scryfall-cards-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.set !== c.set || e.rarity !== c.rarity || e.typeLine !== c.typeLine || e.manaCost !== c.manaCost || 'oracleText' in e || 'oracle_text' in e || 'prices' in e || 'imageUris' in e || 'image_uris' in e || 'legalities' in e || 'artist' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`scryfall-cards-search readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('scryfall-cards-search readback accepted/price');
  return rb as ScryfallCardsSearchTrueReadback;
}

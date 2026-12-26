// 意义引擎第一百一一门 Scryfall 卡牌检索正式目录卡（CMD254·liudi-real-s3d7-1225）
// 草案证据（hundredeleventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=287 为 total_cards、
// q=dragon&unique=cards 查询口径，样本为第一页前三条，非全部匹配卡明细；
// 样本只收 id/name/set/rarity/typeLine/manaCost，
// 不收 oracle 文本/价格/图片 URI/合法性/画师；许可未核、商用不假设。
import {
  verifyScryfallCardsSearchCatalogDraft,
  type ScryfallCardsSearchCatalogDraft,
} from './scryfall-cards-search-catalog-draft';
export type ScryfallCardsSearchCatalogCard = Omit<ScryfallCardsSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function validateScryfallCardsSearchCatalogCard(v: unknown): ScryfallCardsSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('scryfall-cards-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('scryfall-cards-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ScryfallCardsSearchCatalogDraft;
  const r = verifyScryfallCardsSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`scryfall-cards-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=dragon&unique=cards&order=name') {
    throw new Error('scryfall-cards-search query scope mismatch');
  }
  if (draft.totalResults !== 287) {
    throw new Error('scryfall-cards-search totalResults must be 287 (total_cards, q=dragon unique=cards scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!UUID_RE.test(e.id) || !e.name || !e.set || !e.rarity || !e.typeLine
      || typeof e.manaCost !== 'string'
      || 'oracleText' in e || 'oracle_text' in e || 'prices' in e
      || 'imageUris' in e || 'image_uris' in e || 'legalities' in e || 'artist' in e) {
      throw new Error('scryfall-cards-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('scryfall-cards-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ScryfallCardsSearchCatalogDraft };

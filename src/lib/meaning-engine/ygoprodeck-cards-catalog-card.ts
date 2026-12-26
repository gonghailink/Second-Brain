// 意义引擎第二百一十二门 YGOPRODeck 卡牌目录正式目录卡
// (CMD254·liudi-real-s6k89-1225)
// 草案证据原样升级 status，三 pending 不变。
// meta.total_rows=14752 为接口给的卡牌总数口径，
// num=3 是查询量，样本前三非全部明细；
// 样本只收 id/name/type，不收 desc/card_images/card_prices 明细；
// 许可 unchecked、商用不假设。
import {
  verifyYgoprodeckCardsCatalogDraft,
  type YgoprodeckCardsCatalogDraft,
} from './ygoprodeck-cards-catalog-draft';
export type YgoprodeckCardsCatalogCard = Omit<YgoprodeckCardsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [149694341, 80181649, 34541863];
export function validateYgoprodeckCardsCatalogCard(v: unknown): YgoprodeckCardsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ygoprodeck-cards card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ygoprodeck-cards card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as YgoprodeckCardsCatalogDraft;
  const r = verifyYgoprodeckCardsCatalogDraft(draft);
  if (!r.ok) throw new Error(`ygoprodeck-cards card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 14752) {
    throw new Error('ygoprodeck-cards totalResults must stay 14752 (meta.total_rows interface card total caliber, num=3 is query size)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('ygoprodeck-cards entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('desc' in rec || 'card_images' in rec || 'card_prices' in rec) {
      throw new Error('ygoprodeck-cards entry must not carry desc/card_images/card_prices detail field');
    }
    if (typeof e.id !== 'number' || !e.name || !e.type) {
      throw new Error('ygoprodeck-cards entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ygoprodeck-cards fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { YgoprodeckCardsCatalogDraft };

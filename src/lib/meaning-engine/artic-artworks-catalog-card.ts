// 意义引擎第二百一十一门 Art Institute of Chicago 藏品目录正式目录卡
// (CMD254·liudi-real-s2m80-1225)
// 草案证据原样升级 status，三 pending 不变。
// pagination.total=133668 为接口给的藏品总数口径，
// limit=3 是查询量，样本前三非全部明细；
// 样本只收 id/title/artistTitle，不收 description/image 明细；
// 许可 unchecked、商用不假设。
import {
  verifyArticArtworksCatalogDraft,
  type ArticArtworksCatalogDraft,
} from './artic-artworks-catalog-draft';
export type ArticArtworksCatalogCard = Omit<ArticArtworksCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [102472, 102471, 102470];
export function validateArticArtworksCatalogCard(v: unknown): ArticArtworksCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('artic-artworks card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('artic-artworks card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ArticArtworksCatalogDraft;
  const r = verifyArticArtworksCatalogDraft(draft);
  if (!r.ok) throw new Error(`artic-artworks card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 133668) {
    throw new Error('artic-artworks totalResults must stay 133668 (pagination.total interface artworks total caliber, limit=3 is query size)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('artic-artworks entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('description' in rec || 'image_id' in rec) {
      throw new Error('artic-artworks entry must not carry description/image detail field');
    }
    if (typeof e.id !== 'number' || !e.title || !e.artistTitle) {
      throw new Error('artic-artworks entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('artic-artworks fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ArticArtworksCatalogDraft };

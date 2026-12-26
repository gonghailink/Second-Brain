// 意义引擎第一百九十九门 Chuck Norris 笑话分类正式目录卡
// (CMD254·liudi-real-s2m64-1225)
// 草案证据原样升级 status，三 pending 不变。
// 裸数组未给总数字段 totalResults=null 不垫数，本次实查
// 返回 16 个分类、样本前三非全部明细；样本只收 category，
// 不收笑话正文/icon_url/url 明细；许可 unchecked、商用不假设。
import {
  verifyChucknorrisCategoriesCatalogDraft,
  type ChucknorrisCategoriesCatalogDraft,
} from './chucknorris-categories-catalog-draft';
export type ChucknorrisCategoriesCatalogCard = Omit<ChucknorrisCategoriesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['animal', 'career', 'celebrity'];
export function validateChucknorrisCategoriesCatalogCard(v: unknown): ChucknorrisCategoriesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('chucknorris-categories card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('chucknorris-categories card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ChucknorrisCategoriesCatalogDraft;
  const r = verifyChucknorrisCategoriesCatalogDraft(draft);
  if (!r.ok) throw new Error(`chucknorris-categories card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('chucknorris-categories totalResults must stay null (bare array, no total field)');
  }
  const keys = draft.entries.map((e) => e.category);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('chucknorris-categories entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('value' in rec || 'icon_url' in rec || 'url' in rec) {
      throw new Error('chucknorris-categories entry must not carry joke detail fields');
    }
    if (!e.category) {
      throw new Error('chucknorris-categories category invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('chucknorris-categories fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ChucknorrisCategoriesCatalogDraft };

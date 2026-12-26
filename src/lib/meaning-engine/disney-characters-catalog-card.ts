// 意义引擎第一百九十五门 Disney 角色目录正式目录卡
// (CMD254·liudi-real-s1m58-1225)
// 草案证据原样升级 status，三 pending 不变。
// info.count=3 为 page-size 口径、totalPages=3274,
// 接口未给角色总数字段，totalResults=null 不垫数,
// 本次实查返回 3 个角色、样本前三非全部明细；
// 样本只收 id/name，不收 films/tvShows/imageUrl 明细；
// 许可 unchecked、商用不假设。
import {
  verifyDisneyCharactersCatalogDraft,
  type DisneyCharactersCatalogDraft,
} from './disney-characters-catalog-draft';
export type DisneyCharactersCatalogCard = Omit<DisneyCharactersCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [112, 18, 16];
export function validateDisneyCharactersCatalogCard(v: unknown): DisneyCharactersCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('disney-characters card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('disney-characters card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DisneyCharactersCatalogDraft;
  const r = verifyDisneyCharactersCatalogDraft(draft);
  if (!r.ok) throw new Error(`disney-characters card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('disney-characters totalResults must stay null (count is page-size scope)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('disney-characters entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('films' in rec || 'tvShows' in rec || 'imageUrl' in rec) {
      throw new Error('disney-characters entry must not carry detail fields');
    }
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.name) {
      throw new Error('disney-characters id/name invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('disney-characters fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DisneyCharactersCatalogDraft };

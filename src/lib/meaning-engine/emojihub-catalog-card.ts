// 意义引擎第一百九十八门 EmojiHub 表情目录正式目录卡
// (CMD254·liudi-real-s1m62-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口裸数组未给总数字段 totalResults=null 不垫数，
// 本次实查返回 1791 条、样本前三非全部明细；
// 样本只收 name/unicode，不收 category/group/htmlCode
// 明细；许可 unchecked、商用不假设。
import {
  verifyEmojihubCatalogDraft,
  type EmojihubCatalogDraft,
} from './emojihub-catalog-draft';
export type EmojihubCatalogCard = Omit<EmojihubCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['U+1F600', 'U+1F601', 'U+1F602'];
export function validateEmojihubCatalogCard(v: unknown): EmojihubCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('emojihub card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('emojihub card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EmojihubCatalogDraft;
  const r = verifyEmojihubCatalogDraft(draft);
  if (!r.ok) throw new Error(`emojihub card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('emojihub totalResults must stay null (bare-array, no total field)');
  }
  const keys = draft.entries.map((e) => e.unicode);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('emojihub entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('category' in rec || 'group' in rec || 'htmlCode' in rec) {
      throw new Error('emojihub entry must not carry detail fields');
    }
    if (!e.name || !e.unicode) throw new Error('emojihub name/unicode invalid');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('emojihub fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EmojihubCatalogDraft };

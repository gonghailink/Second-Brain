// 意义引擎第二百零一门 LanguageTool 语言目录正式目录卡
// (CMD254·liudi-real-s1m66-1225)
// 草案证据原样升级 status，三 pending 不变。
// 裸数组未给总数字段 totalResults=null 不垫数，本次实查
// 数组长 62(抓取口径)、样本前三非全部明细；样本只收
// name/code/longCode；许可 unchecked、商用不假设。
import {
  verifyLanguagetoolLanguagesCatalogDraft,
  type LanguagetoolLanguagesCatalogDraft,
} from './languagetool-languages-catalog-draft';
export type LanguagetoolLanguagesCatalogCard = Omit<LanguagetoolLanguagesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['ar', 'ast-ES', 'be-BY'];
export function validateLanguagetoolLanguagesCatalogCard(v: unknown): LanguagetoolLanguagesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('languagetool-languages card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('languagetool-languages card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as LanguagetoolLanguagesCatalogDraft;
  const r = verifyLanguagetoolLanguagesCatalogDraft(draft);
  if (!r.ok) throw new Error(`languagetool-languages card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('languagetool-languages totalResults must stay null (bare array, no total field)');
  }
  const keys = draft.entries.map((e) => e.longCode);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('languagetool-languages entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if (Object.keys(rec).some((k) => !['name', 'code', 'longCode'].includes(k))) {
      throw new Error('languagetool-languages entry must carry name/code/longCode only');
    }
    if (!e.name || !e.code || !e.longCode) {
      throw new Error('languagetool-languages entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('languagetool-languages fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { LanguagetoolLanguagesCatalogDraft };

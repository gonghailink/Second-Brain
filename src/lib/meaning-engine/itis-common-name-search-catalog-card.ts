// 意义引擎第一百七十九门 ITIS 俗名检索正式目录卡
// (CMD254·liudi-real-s6k45-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段 totalResults=null 不垫数，
// 本次实查 commonNames 85 条，样本前三非全部
// 明细；样本只收 commonName/language/tsn，
// 不收 class 等明细；许可 unchecked、商用不假设。
import {
  verifyItisCommonNameSearchCatalogDraft,
  type ItisCommonNameSearchCatalogDraft,
} from './itis-common-name-search-catalog-draft';
export type ItisCommonNameSearchCatalogCard = Omit<ItisCommonNameSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['trouts and salmons|161931', 'trouts|161931', 'trout-perches|164386'];
export function validateItisCommonNameSearchCatalogCard(v: unknown): ItisCommonNameSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('itis-common-name-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('itis-common-name-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ItisCommonNameSearchCatalogDraft;
  const r = verifyItisCommonNameSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`itis-common-name-search card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('itis-common-name-search totalResults must stay null (interface gives no total field)');
  }
  const keys = draft.entries.map((e) => `${e.commonName}|${e.tsn}`);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('itis-common-name-search entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['class', 'scientificName', 'kingdom', 'author', 'usage']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`itis-common-name-search entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('itis-common-name-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ItisCommonNameSearchCatalogDraft };

// 意义引擎第一百八十九门 Nationalize 姓名国籍预测正式目录卡
// (CMD254·liudi-real-s1m50-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口 count=2540137 为姓名样本量口径、非预测
// 条数总数，totalResults=null 不垫数，本次实查
// 返回 5 条国家预测、样本前三非全部明细；样本
// 只收 countryId/probability，不收 count/name
// 明细；预测非事实；许可 unchecked、商用不假设。
import {
  verifyNationalizeNameCatalogDraft,
  type NationalizeNameCatalogDraft,
} from './nationalize-name-catalog-draft';
export type NationalizeNameCatalogCard = Omit<NationalizeNameCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['US', 'DE', 'GB'];
export function validateNationalizeNameCatalogCard(v: unknown): NationalizeNameCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nationalize-name card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nationalize-name card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NationalizeNameCatalogDraft;
  const r = verifyNationalizeNameCatalogDraft(draft);
  if (!r.ok) throw new Error(`nationalize-name card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('nationalize-name totalResults must stay null (count is sample-size scope)');
  }
  const keys = draft.entries.map((e) => e.countryId);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('nationalize-name entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['count', 'name']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`nationalize-name entry must not carry ${banned}`);
      }
    }
    if (!(e.probability > 0 && e.probability < 1)) {
      throw new Error('nationalize-name probability out of range');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nationalize-name fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NationalizeNameCatalogDraft };

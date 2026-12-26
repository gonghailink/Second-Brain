// 意义引擎第一百九十四门 Genderize 姓名性别预测正式目录卡
// (CMD254·liudi-real-s6k65-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给预测总数字段(per-name count 为样本量
// 口径)，totalResults=null 不垫数，本次实查返回
// 3 个姓名、样本即所查三名非全部明细；样本只收
// name/gender/probability，不收 count 明细；
// 预测非事实；许可 unchecked、商用不假设。
import {
  verifyGenderizeNameGenderCatalogDraft,
  type GenderizeNameGenderCatalogDraft,
} from './genderize-name-gender-catalog-draft';
export type GenderizeNameGenderCatalogCard = Omit<GenderizeNameGenderCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['michael', 'mary', 'james'];
export function validateGenderizeNameGenderCatalogCard(v: unknown): GenderizeNameGenderCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('genderize-name-gender card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('genderize-name-gender card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GenderizeNameGenderCatalogDraft;
  const r = verifyGenderizeNameGenderCatalogDraft(draft);
  if (!r.ok) throw new Error(`genderize-name-gender card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('genderize-name-gender totalResults must stay null (count is sample-size scope)');
  }
  const keys = draft.entries.map((e) => e.name);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('genderize-name-gender entry keys incomplete');
  }
  for (const e of draft.entries) {
    if ('count' in (e as unknown as Record<string, unknown>)) {
      throw new Error('genderize-name-gender entry must not carry count');
    }
    if (!e.gender || e.probability < 0 || e.probability > 1) {
      throw new Error('genderize-name-gender gender/probability out of range');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('genderize-name-gender fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GenderizeNameGenderCatalogDraft };

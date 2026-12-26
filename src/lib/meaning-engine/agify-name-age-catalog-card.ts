// 意义引擎第一百九十三门 Agify 姓名年龄预测正式目录卡
// (CMD254·liudi-real-s2m56-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给预测总数字段(per-name count 为样本量
// 口径)，totalResults=null 不垫数，本次实查返回
// 3 个姓名、样本即所查三名非全部明细；样本只收
// name/age，不收 count 明细；预测非事实；
// 许可 unchecked、商用不假设。
import {
  verifyAgifyNameAgeCatalogDraft,
  type AgifyNameAgeCatalogDraft,
} from './agify-name-age-catalog-draft';
export type AgifyNameAgeCatalogCard = Omit<AgifyNameAgeCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['michael', 'mary', 'james'];
export function validateAgifyNameAgeCatalogCard(v: unknown): AgifyNameAgeCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('agify-name-age card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('agify-name-age card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as AgifyNameAgeCatalogDraft;
  const r = verifyAgifyNameAgeCatalogDraft(draft);
  if (!r.ok) throw new Error(`agify-name-age card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('agify-name-age totalResults must stay null (count is sample-size scope)');
  }
  const keys = draft.entries.map((e) => e.name);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('agify-name-age entry keys incomplete');
  }
  for (const e of draft.entries) {
    if ('count' in (e as unknown as Record<string, unknown>)) {
      throw new Error('agify-name-age entry must not carry count');
    }
    if (!Number.isInteger(e.age) || e.age <= 0 || e.age > 130) {
      throw new Error('agify-name-age age out of range');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('agify-name-age fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { AgifyNameAgeCatalogDraft };

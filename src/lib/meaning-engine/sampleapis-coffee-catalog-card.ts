// 意义引擎第一百九十六门 SampleAPIs 咖啡目录正式目录卡
// (CMD254·liudi-real-s2m60-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口裸数组未给总数字段，totalResults=null 不垫数,
// 本次实查返回 20 条、样本前三非全部明细；
// 样本只收 id/title，不收 description/ingredients/image 明细；
// 许可 unchecked、商用不假设。
import {
  verifySampleapisCoffeeCatalogDraft,
  type SampleapisCoffeeCatalogDraft,
} from './sampleapis-coffee-catalog-draft';
export type SampleapisCoffeeCatalogCard = Omit<SampleapisCoffeeCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [1, 2, 3];
export function validateSampleapisCoffeeCatalogCard(v: unknown): SampleapisCoffeeCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('sampleapis-coffee card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('sampleapis-coffee card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as SampleapisCoffeeCatalogDraft;
  const r = verifySampleapisCoffeeCatalogDraft(draft);
  if (!r.ok) throw new Error(`sampleapis-coffee card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('sampleapis-coffee totalResults must stay null (bare-array, no total field)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('sampleapis-coffee entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('description' in rec || 'ingredients' in rec || 'image' in rec) {
      throw new Error('sampleapis-coffee entry must not carry detail fields');
    }
    if (!Number.isInteger(e.id) || e.id <= 0 || !e.title) {
      throw new Error('sampleapis-coffee id/title invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('sampleapis-coffee fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SampleapisCoffeeCatalogDraft };

// 意义引擎第二百一十门 FIRST EPSS 正式目录卡
// (CMD254·liudi-real-s1m78-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口 total=434025 为 EPSS 评分记录总数口径，
// limit=3 是查询量，样本前三非全部明细；
// 样本只收 cve，不收 epss/percentile 评分明细；许可 unchecked、商用不假设。
import {
  verifyFirstEpssCatalogDraft,
  type FirstEpssCatalogDraft,
} from './first-epss-catalog-draft';
export type FirstEpssCatalogCard = Omit<FirstEpssCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['CVE-2027-20601', 'CVE-2027-20600', 'CVE-2027-20599'];
export function validateFirstEpssCatalogCard(v: unknown): FirstEpssCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('first-epss card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('first-epss card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FirstEpssCatalogDraft;
  const r = verifyFirstEpssCatalogDraft(draft);
  if (!r.ok) throw new Error(`first-epss card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 434025) {
    throw new Error('first-epss totalResults must stay 434025 (interface total caliber, limit=3 is query size)');
  }
  const keys = draft.entries.map((e) => e.cve);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('first-epss entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('epss' in rec || 'percentile' in rec) {
      throw new Error('first-epss entry must not carry epss/percentile detail field');
    }
    if (!e.cve) {
      throw new Error('first-epss entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('first-epss fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FirstEpssCatalogDraft };

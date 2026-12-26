// 意义引擎第一百四十四门 UNHCR 难民人口统计正式目录卡
// (CMD254·liudi-real-s1m1-1225)
// 草案证据（hundredfortyfour-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口 total=[] 未给总数 totalResults=null
// 不垫数（maxPages=69 分页口径非条目总数），样本前三来源国非全部
// 明细；样本只收 year/coo/cooName/refugees/asylumSeekers/idps，
// 不收 coa 明细/stateless/ooc/oip/hst；许可 unchecked、商用不假设。
import {
  verifyUnhcrCatalogDraft,
  type UnhcrCatalogDraft,
} from './unhcr-population-catalog-draft';
export type UnhcrPopulationCatalogCard = Omit<UnhcrCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_COOS = ['AFG', 'AIA', 'ALB'];
export function validateUnhcrPopulationCatalogCard(v: unknown): UnhcrPopulationCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('unhcr-population card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('unhcr-population card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UnhcrCatalogDraft;
  const r = verifyUnhcrCatalogDraft(draft);
  if (!r.ok) throw new Error(`unhcr-population card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'year=2023&coo_all=true&limit=3') throw new Error('unhcr-population query scope mismatch');
  if (draft.totalResults !== null) {
    throw new Error('unhcr-population totalResults must stay null (interface total=[] gives no count)');
  }
  const coos = draft.entries.map((e) => e.coo);
  if (JSON.stringify(coos) !== JSON.stringify(EXPECTED_COOS)) {
    throw new Error('unhcr-population entry coos incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['coa', 'stateless', 'ooc', 'oip', 'hst']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`unhcr-population entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('unhcr-population fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UnhcrCatalogDraft };

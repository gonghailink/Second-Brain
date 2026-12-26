// 意义引擎第一百一十八门 Hipolabs Universities 高校目录正式目录卡（CMD254·liudi-real-s1h9-1225）
// 草案证据（hundredeighteenth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=321 为返回数组长度、
// country=Germany 口径，样本为前三条，非全部高校明细；
// 样本只收 name/alphaTwoCode/country/stateProvince/domainCount/firstDomain，
// 不收 web_pages；许可 unchecked、商用不假设。
import {
  verifyHipolabsUniversitiesCatalogDraft,
  type HipolabsUniversitiesCatalogDraft,
} from './hipolabs-universities-catalog-draft';
export type HipolabsUniversitiesCatalogCard = Omit<HipolabsUniversitiesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateHipolabsUniversitiesCatalogCard(v: unknown): HipolabsUniversitiesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('hipolabs-universities card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('hipolabs-universities card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HipolabsUniversitiesCatalogDraft;
  const r = verifyHipolabsUniversitiesCatalogDraft(draft);
  if (!r.ok) throw new Error(`hipolabs-universities card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'country=Germany') {
    throw new Error('hipolabs-universities query scope mismatch');
  }
  if (draft.totalResults !== 321) {
    throw new Error('hipolabs-universities totalResults must be 321 (returned array length, country=Germany scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!e.name || !e.alphaTwoCode || !e.country || !e.firstDomain) {
      throw new Error('hipolabs-universities entry identity incomplete');
    }
    for (const banned of ['web_pages', 'webPages', 'domains']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`hipolabs-universities entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('hipolabs-universities fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HipolabsUniversitiesCatalogDraft };

// 意义引擎第六十六门 FDIC BankFind 银行机构注册表正式目录卡（CMD254·liudi-real-s3bl-1225）
// 草案证据（sixtysixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=4191 为
// meta.total、ACTIVE:1 查询口径，样本为 CERT 升序前三条，非全部机构
// 明细；样本只收 cert/name/stateName/active/asset/deposit，不收地址与
// 联系方式；asset/deposit 为接口原值、单位未核不冒充；许可未核，商用不假设。
import {
  verifyFdicInstitutionsCatalogDraft,
  type FdicInstitutionsCatalogDraft,
} from './fdic-institutions-catalog-draft';
export type FdicInstitutionsCatalogCard = Omit<FdicInstitutionsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const FDIC_INSTITUTIONS_TOTAL = 4191;
export function validateFdicInstitutionsCatalogCard(v: unknown): FdicInstitutionsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('fdic-institutions card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('fdic-institutions card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FdicInstitutionsCatalogDraft;
  const r = verifyFdicInstitutionsCatalogDraft(draft);
  if (!r.ok) throw new Error(`fdic-institutions card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'Institutions filters=ACTIVE:1 limit=3 sort_by=CERT ASC') {
    throw new Error('fdic-institutions query scope mismatch');
  }
  if (draft.totalResults !== FDIC_INSTITUTIONS_TOTAL) {
    throw new Error('fdic-institutions totalResults must be 4191');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.cert) || e.cert <= 0
      || !e.name
      || !e.stateName
      || e.active !== 1
      || !(e.asset >= 0)
      || !(e.deposit >= 0)
      || 'address' in e || 'contact' in e) {
      throw new Error('fdic-institutions entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('fdic-institutions fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FdicInstitutionsCatalogDraft };

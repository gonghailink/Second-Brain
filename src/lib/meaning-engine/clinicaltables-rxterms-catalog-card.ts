// 意义引擎第一百六十六门 NLM Clinical Tables RxTerms 药名搜索
// 正式目录卡(CMD254·liudi-real-s3k25-1225)
// 草案证据原样升级 status，三 pending 不变。接口明示 total=15，
// 明标 terms=aspirin 查询口径、非 RxTerms 全集，样本前三非全部
// 明细；样本只收 name，不收代码/剂型明细/处方信息；许可
// unchecked、商用不假设。
import {
  verifyClinicalTablesRxTermsCatalogDraft,
  type ClinicalTablesRxTermsCatalogDraft,
} from './clinicaltables-rxterms-catalog-draft';
export type ClinicalTablesRxTermsCatalogCard = Omit<ClinicalTablesRxTermsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NAMES = [
  'Aspirin (Oral Pill)', 'Aspirin (Chewable)', 'Aspirin/oxyCODONE (Oral Pill)',
];
export function validateClinicalTablesRxTermsCatalogCard(v: unknown): ClinicalTablesRxTermsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('clinicaltables-rxterms card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('clinicaltables-rxterms card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ClinicalTablesRxTermsCatalogDraft;
  const r = verifyClinicalTablesRxTermsCatalogDraft(draft);
  if (!r.ok) throw new Error(`clinicaltables-rxterms card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 15) {
    throw new Error('clinicaltables-rxterms totalResults must stay 15 (aspirin query scope)');
  }
  const names = draft.entries.map((e) => e.name);
  if (JSON.stringify(names) !== JSON.stringify(EXPECTED_NAMES)) {
    throw new Error('clinicaltables-rxterms entry names incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['code', 'strength', 'prescription']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`clinicaltables-rxterms entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('clinicaltables-rxterms fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ClinicalTablesRxTermsCatalogDraft };

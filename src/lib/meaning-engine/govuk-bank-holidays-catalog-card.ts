// 意义引擎第三十三门 GOV.UK 银行假日正式目录卡（CMD254·liudi-real-s6aq-1225）
// 草案证据（thirtythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=253 为文件三区
// (england-and-wales 75/scotland 85/northern-ireland 93)事件合计口径，
// 非全部英国假日历史；许可未核，商用不假设。
import {
  verifyGovukBankHolidaysCatalogDraft,
  type GovukBankHolidaysCatalogDraft,
} from './govuk-bank-holidays-catalog-draft';
export type GovukBankHolidaysCatalogCard = Omit<GovukBankHolidaysCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateGovukBankHolidaysCatalogCard(v: unknown): GovukBankHolidaysCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('govuk-bank-holidays card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('govuk-bank-holidays card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GovukBankHolidaysCatalogDraft;
  const r = verifyGovukBankHolidaysCatalogDraft(draft);
  if (!r.ok) throw new Error(`govuk-bank-holidays card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'bank-holidays.json all divisions, sample england-and-wales upcoming from 2026-12-25 limit=3') {
    throw new Error('govuk-bank-holidays query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.division || !e.title || !e.date) throw new Error('govuk-bank-holidays entry identity incomplete');
  }
  if (draft.totalResults !== 253) {
    throw new Error('govuk-bank-holidays totalResults must stay 253 (file three-division scope)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('govuk-bank-holidays fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GovukBankHolidaysCatalogDraft };

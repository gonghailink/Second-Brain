// 意义引擎第一百三十四门 Nager.Date 公共假日正式目录卡（CMD254·liudi-real-s1j9-1225）
// 草案证据（hundredthirtyfour-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=19 为返回数组
// DE 2026 公共假日口径，样本前三条按日期序，非全球假日总数；
// 样本只收 date/name/localName/global/countyCount，不收 launchYear 明细；
// 许可 unchecked、商用不假设，delivered=false accepted=false price=null。
import {
  verifyNagerHolidaysCatalogDraft,
  type NagerHolidaysCatalogDraft,
} from './nager-holidays-catalog-draft';
export type NagerHolidaysCatalogCard = Omit<NagerHolidaysCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_DATES = ['2026-01-01', '2026-01-06', '2026-03-08'];
export function validateNagerHolidaysCatalogCard(v: unknown): NagerHolidaysCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nager-holidays card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nager-holidays card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NagerHolidaysCatalogDraft;
  const r = verifyNagerHolidaysCatalogDraft(draft);
  if (!r.ok) throw new Error(`nager-holidays card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'PublicHolidays/2026/DE') {
    throw new Error('nager-holidays query scope mismatch');
  }
  if (draft.totalResults !== 19) {
    throw new Error('nager-holidays totalResults must stay 19 DE 2026 returned-array scope');
  }
  const dates = draft.entries.map((e) => e.date);
  if (JSON.stringify(dates) !== JSON.stringify(EXPECTED_DATES)) {
    throw new Error('nager-holidays entry dates incomplete');
  }
  for (const e of draft.entries) {
    if (!e.name || !e.localName) throw new Error('nager-holidays entry identity incomplete');
    for (const banned of ['launchYear', 'counties', 'types', 'fixed']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`nager-holidays entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nager-holidays fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NagerHolidaysCatalogDraft };

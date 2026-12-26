// 意义引擎第五十四门 Internet Archive 数字档案正式目录卡（CMD254·liudi-real-s1bk-1225）
// 草案证据（fiftyfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=26095808 为
// response.numFound、q=mediatype:texts AND language:eng 查询口径，样本为第一页三条，
// 非全部档案明细；样本只收 identifier/title/year；许可未核，商用不假设。
import {
  verifyInternetArchiveCatalogDraft,
  type InternetArchiveCatalogDraft,
} from './internet-archive-catalog-draft';
export type InternetArchiveCatalogCard = Omit<InternetArchiveCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const INTERNET_ARCHIVE_TOTAL = 26095808;
export function validateInternetArchiveCatalogCard(v: unknown): InternetArchiveCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('internet-archive card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('internet-archive card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as InternetArchiveCatalogDraft;
  const r = verifyInternetArchiveCatalogDraft(draft);
  if (!r.ok) throw new Error(`internet-archive card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'advancedsearch q=mediatype:texts AND language:eng rows=3 page=1') {
    throw new Error('internet-archive query scope mismatch');
  }
  if (draft.totalResults !== INTERNET_ARCHIVE_TOTAL) {
    throw new Error('internet-archive totalResults must be 26095808');
  }
  for (const e of draft.entries) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(e.identifier) || !e.title
      || !Number.isInteger(e.year) || e.year <= 0) {
      throw new Error('internet-archive entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('internet-archive fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { InternetArchiveCatalogDraft };

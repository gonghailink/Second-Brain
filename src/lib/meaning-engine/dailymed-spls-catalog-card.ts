// 意义引擎第六十九门 DailyMed 药品标签 SPL 正式目录卡（CMD254·liudi-real-s3bp-1225）
// 草案证据（sixtyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=159025 为
// metadata.total_elements SPL 标签清单口径，样本为第一页三条，非全部标签
// 明细；样本只收 setid/title/publishedDate/splVersion，不收标签正文；
// 许可未核，商用不假设。
import {
  verifyDailyMedSplsCatalogDraft,
  type DailyMedSplsCatalogDraft,
} from './dailymed-spls-catalog-draft';
export type DailyMedSplsCatalogCard = Omit<DailyMedSplsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const DAILYMED_SPLS_TOTAL = 159025;
const SETID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function validateDailyMedSplsCatalogCard(v: unknown): DailyMedSplsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('dailymed-spls card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('dailymed-spls card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DailyMedSplsCatalogDraft;
  const r = verifyDailyMedSplsCatalogDraft(draft);
  if (!r.ok) throw new Error(`dailymed-spls card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'spls.json?pagesize=3') {
    throw new Error('dailymed-spls query scope mismatch');
  }
  if (draft.totalResults !== DAILYMED_SPLS_TOTAL) {
    throw new Error('dailymed-spls totalResults must be 159025');
  }
  for (const e of draft.entries) {
    if (!SETID_RE.test(e.setid)
      || !e.title
      || !/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/.test(e.publishedDate)
      || !Number.isInteger(e.splVersion) || e.splVersion <= 0
      || 'labelBody' in e
      || 'description' in e) {
      throw new Error('dailymed-spls entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('dailymed-spls fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DailyMedSplsCatalogDraft };

// 意义引擎第一百零一门 Mozilla Add-ons 浏览器扩展检索正式目录卡（CMD254·liudi-real-s1f7-1225）
// 草案证据（hundredfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=357 为
// count、q=climate&type=extension 查询口径，样本为第一页三条，非全部
// 扩展明细；样本只收 id/slug/name/type/averageDailyUsers，不收
// authors/description/current_version/icons；许可未核、商用不假设。
import {
  verifyMozillaAddonsSearchCatalogDraft,
  type MozillaAddonsSearchCatalogDraft,
} from './mozilla-addons-search-catalog-draft';
export type MozillaAddonsSearchCatalogCard = Omit<MozillaAddonsSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
export function validateMozillaAddonsSearchCatalogCard(v: unknown): MozillaAddonsSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('mozilla-addons-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('mozilla-addons-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MozillaAddonsSearchCatalogDraft;
  const r = verifyMozillaAddonsSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`mozilla-addons-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=climate&page_size=3&type=extension') {
    throw new Error('mozilla-addons-search query scope mismatch');
  }
  if (draft.totalResults !== 357) {
    throw new Error('mozilla-addons-search totalResults must be 357 (count, q=climate&type=extension scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.id) || e.id <= 0 || !SLUG_RE.test(e.slug) || !e.name
      || e.type !== 'extension'
      || !Number.isInteger(e.averageDailyUsers) || e.averageDailyUsers < 0
      || 'authors' in e || 'description' in e || 'current_version' in e || 'icons' in e) {
      throw new Error('mozilla-addons-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('mozilla-addons-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MozillaAddonsSearchCatalogDraft };

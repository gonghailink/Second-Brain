// 意义引擎第一百零三门 NuGet 包检索正式目录卡（CMD254·liudi-real-s2e9-1225）
// 草案证据（hundredthird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=28 为
// totalHits、q=climate 查询口径，样本为第一页三条，非全部包明细；
// 样本只收 id/version/totalDownloads/verified，不收
// description/authors/owners/projectUrl/licenseUrl/versions；
// 许可未核、商用不假设。
import {
  verifyNugetSearchCatalogDraft,
  type NugetSearchCatalogDraft,
} from './nuget-search-catalog-draft';
export type NugetSearchCatalogCard = Omit<NugetSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export function validateNugetSearchCatalogCard(v: unknown): NugetSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('nuget-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('nuget-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as NugetSearchCatalogDraft;
  const r = verifyNugetSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`nuget-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=climate&take=3') {
    throw new Error('nuget-search query scope mismatch');
  }
  if (draft.totalResults !== 28) {
    throw new Error('nuget-search totalResults must be 28 (totalHits, q=climate scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!ID_RE.test(e.id) || !e.version
      || !Number.isInteger(e.totalDownloads) || e.totalDownloads < 0
      || typeof e.verified !== 'boolean'
      || 'description' in e || 'authors' in e || 'owners' in e
      || 'projectUrl' in e || 'licenseUrl' in e || 'versions' in e) {
      throw new Error('nuget-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('nuget-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { NugetSearchCatalogDraft };

// 意义引擎第一百零六门 Maven Central 包检索正式目录卡（CMD254·liudi-real-s6g6-1225）
// 草案证据（hundredsixth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=126 为
// numFound、q=weather 查询口径，样本为第一页三条，非全部包明细；
// 样本只收 id/groupId/artifactId/latestVersion/packaging/versionCount/repositoryId，
// 不收 text/ec/timestamp；许可未核、商用不假设。
import {
  verifyMavenSearchCatalogDraft,
  type MavenSearchCatalogDraft,
} from './maven-search-catalog-draft';
export type MavenSearchCatalogCard = Omit<MavenSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateMavenSearchCatalogCard(v: unknown): MavenSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('maven-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('maven-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MavenSearchCatalogDraft;
  const r = verifyMavenSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`maven-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'q=weather&rows=3&wt=json') {
    throw new Error('maven-search query scope mismatch');
  }
  if (draft.totalResults !== 126) {
    throw new Error('maven-search totalResults must be 126 (numFound, q=weather scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (e.id !== `${e.groupId}:${e.artifactId}` || !e.latestVersion || !e.packaging
      || !Number.isInteger(e.versionCount) || e.versionCount <= 0 || !e.repositoryId
      || 'text' in e || 'ec' in e || 'timestamp' in e) {
      throw new Error('maven-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('maven-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MavenSearchCatalogDraft };

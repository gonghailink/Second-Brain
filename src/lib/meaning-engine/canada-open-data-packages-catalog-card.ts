// 意义引擎第九十八门 Canada Open Government 数据集正式目录卡（CMD254·liudi-real-s1f3-1225）
// 草案证据（ninetyeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=2912 为
// result.count、q=climate 查询口径，样本为第一页三条，非全部加拿大
// 开放数据集明细；样本只收 id/title/metadataModified/licenseId/
// organizationName，不收 author_email/maintainer/资源链接/描述；
// 许可未核（样本 license_id 仅原样登记）、商用不假设。
import {
  verifyCanadaOpenDataPackagesCatalogDraft,
  type CanadaOpenDataPackagesCatalogDraft,
} from './canada-open-data-packages-catalog-draft';
export type CanadaOpenDataPackagesCatalogCard = Omit<CanadaOpenDataPackagesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function validateCanadaOpenDataPackagesCatalogCard(v: unknown): CanadaOpenDataPackagesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('canada-open-data-packages card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('canada-open-data-packages card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CanadaOpenDataPackagesCatalogDraft;
  const r = verifyCanadaOpenDataPackagesCatalogDraft(draft);
  if (!r.ok) throw new Error(`canada-open-data-packages card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'package_search?q=climate&rows=3') {
    throw new Error('canada-open-data-packages query scope mismatch');
  }
  if (draft.totalResults !== 2912) {
    throw new Error('canada-open-data-packages totalResults must be 2912 (result.count q=climate scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!UUID_RE.test(e.id) || !e.title || Number.isNaN(Date.parse(e.metadataModified))
      || !e.licenseId || !e.organizationName
      || 'author_email' in e || 'maintainer' in e || 'resources' in e || 'notes' in e) {
      throw new Error('canada-open-data-packages entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('canada-open-data-packages fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CanadaOpenDataPackagesCatalogDraft };

// 意义引擎第二十八门 Cleveland Museum of Art 正式目录卡（CMD254·liudi-real-s3aj-1225）
// 草案证据（twentyeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=41906 为 info.total
// has_image=1 查询口径，非全部馆藏；样本 share_license_status=CC0 仅源内字段，
// 许可未核，商用不假设。
import {
  verifyClevelandArtCatalogDraft,
  type ClevelandArtCatalogDraft,
} from './cleveland-art-catalog-draft';
export type ClevelandArtCatalogCard = Omit<ClevelandArtCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateClevelandArtCatalogCard(v: unknown): ClevelandArtCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('cleveland-art card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('cleveland-art card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ClevelandArtCatalogDraft;
  const r = verifyClevelandArtCatalogDraft(draft);
  if (!r.ok) throw new Error(`cleveland-art card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'limit=3 has_image=1') {
    throw new Error('cleveland-art query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.id || !e.accessionNumber || !e.title || !e.creator) {
      throw new Error('cleveland-art entry identity incomplete');
    }
    if (e.department !== 'American Painting and Sculpture') {
      throw new Error('cleveland-art entry not query-scoped sample');
    }
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('cleveland-art totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('cleveland-art fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ClevelandArtCatalogDraft };

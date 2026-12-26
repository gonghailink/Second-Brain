// 意义引擎第一百七十八门 Met 博物馆馆藏检索正式目录卡
// (CMD254·liudi-real-s2m37-1225)
// 草案证据原样升级 status，三 pending 不变。
// totalResults=179 明标 q=sunflowers 检索口径、
// 非馆藏全集，样本前三 objectID 非全部明细；
// 样本只收 objectId，不收作品明细；许可
// unchecked、商用不假设。
import {
  verifyMetmuseumCollectionSearchCatalogDraft,
  type MetmuseumCollectionSearchCatalogDraft,
} from './metmuseum-collection-search-catalog-draft';
export type MetmuseumCollectionSearchCatalogCard = Omit<MetmuseumCollectionSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [436524, 480725, 484935];
export function validateMetmuseumCollectionSearchCatalogCard(v: unknown): MetmuseumCollectionSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('metmuseum-collection-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('metmuseum-collection-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as MetmuseumCollectionSearchCatalogDraft;
  const r = verifyMetmuseumCollectionSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`metmuseum-collection-search card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 179) {
    throw new Error('metmuseum-collection-search totalResults must stay 179 (q=sunflowers search scope)');
  }
  const ids = draft.entries.map((e) => e.objectId);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('metmuseum-collection-search entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['title', 'artist', 'primaryImage', 'objectDate', 'medium']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`metmuseum-collection-search entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('metmuseum-collection-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { MetmuseumCollectionSearchCatalogDraft };

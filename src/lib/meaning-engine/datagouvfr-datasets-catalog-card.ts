// 意义引擎第一百六十九门 data.gouv.fr 法国开放数据目录
// 正式目录卡(CMD254·liudi-real-s1m25-1225)
// 草案证据原样升级 status，三 pending 不变。接口明示 total=78317，
// 明标数据集目录查询口径，样本前三非全部明细；样本只收
// id/title/slug/createdAt/lastModified，不收 description/
// contact_points/resources/organization；许可 unchecked、商用不假设。
import {
  verifyDataGouvFrDatasetsCatalogDraft,
  type DataGouvFrDatasetsCatalogDraft,
} from './datagouvfr-datasets-catalog-draft';
export type DataGouvFrDatasetsCatalogCard = Omit<DataGouvFrDatasetsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [
  '6b2db5564c31c87fcdd6e3bc', '6b2db5554c31c87fcdd6e3bb', '6b2db5554c31c87fcdd6e3ba',
];
export function validateDataGouvFrDatasetsCatalogCard(v: unknown): DataGouvFrDatasetsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('datagouvfr-datasets card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('datagouvfr-datasets card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DataGouvFrDatasetsCatalogDraft;
  const r = verifyDataGouvFrDatasetsCatalogDraft(draft);
  if (!r.ok) throw new Error(`datagouvfr-datasets card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 78317) {
    throw new Error('datagouvfr-datasets totalResults must stay 78317 (dataset directory query scope)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('datagouvfr-datasets entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'contact_points', 'resources', 'organization']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`datagouvfr-datasets entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('datagouvfr-datasets fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DataGouvFrDatasetsCatalogDraft };

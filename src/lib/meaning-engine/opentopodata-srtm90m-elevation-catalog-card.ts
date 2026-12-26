// 意义引擎第一百八十三门 OpenTopoData 高程正式目录卡
// (CMD254·liudi-real-s1m42-1225)
// 草案证据原样升级 status，三 pending 不变。
// totalResults=3 明标本次 locations 三点检索口径、
// 非全球高程全集，样本三条即本次返回全部；
// 样本只收 dataset/elevation/lat/lng，
// 不收 location 等明细；许可 unchecked、商用不假设。
import {
  verifyOpentopodataSrtm90mElevationCatalogDraft,
  type OpentopodataSrtm90mElevationCatalogDraft,
} from './opentopodata-srtm90m-elevation-catalog-draft';
export type OpentopodataSrtm90mElevationCatalogCard = Omit<OpentopodataSrtm90mElevationCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['35.68|139.69', '27.99|86.93', '46.85|7.98'];
export function validateOpentopodataSrtm90mElevationCatalogCard(v: unknown): OpentopodataSrtm90mElevationCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('opentopodata-srtm90m-elevation card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('opentopodata-srtm90m-elevation card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OpentopodataSrtm90mElevationCatalogDraft;
  const r = verifyOpentopodataSrtm90mElevationCatalogDraft(draft);
  if (!r.ok) throw new Error(`opentopodata-srtm90m-elevation card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 3) {
    throw new Error('opentopodata-srtm90m-elevation totalResults must stay 3 (three locations query scope)');
  }
  const keys = draft.entries.map((e) => `${e.lat}|${e.lng}`);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('opentopodata-srtm90m-elevation entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['location', 'place', 'name', 'country']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`opentopodata-srtm90m-elevation entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('opentopodata-srtm90m-elevation fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OpentopodataSrtm90mElevationCatalogDraft };

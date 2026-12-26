// 意义引擎第一百五十七门 Smithsonian GVP 全新世火山目录正式目录卡
// (CMD254·liudi-real-s1m13-1225)
// 草案证据（hundredfiftyseven-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口明示 totalFeatures=1206，totalResults=1206
// 明标全新世火山图层口径，样本前三条非全部明细；样本只收
// volcanoNumber/name/primaryType/country/region，不收 geometry/经纬度/
// 高程/喷发史明细；许可 unchecked、商用不假设。
import {
  verifyGvpCatalogDraft,
  type GvpCatalogDraft,
} from './gvp-volcanoes-catalog-draft';
export type GvpCatalogCard = Omit<GvpCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [355091, 355092, 355093];
export function validateGvpCatalogCard(v: unknown): GvpCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('gvp-volcanoes card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('gvp-volcanoes card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as GvpCatalogDraft;
  const r = verifyGvpCatalogDraft(draft);
  if (!r.ok) throw new Error(`gvp-volcanoes card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 1206) {
    throw new Error('gvp-volcanoes totalResults must stay 1206 (Holocene layer scope)');
  }
  const ids = draft.entries.map((e) => e.volcanoNumber);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('gvp-volcanoes entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['geometry', 'latitude', 'longitude', 'elevation', 'lastEruptionYear']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`gvp-volcanoes entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('gvp-volcanoes fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { GvpCatalogDraft };

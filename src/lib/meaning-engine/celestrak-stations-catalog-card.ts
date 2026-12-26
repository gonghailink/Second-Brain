// 意义引擎第一百三十门 CelesTrak 空间站轨道根数正式目录卡（CMD254·liudi-real-s3i9-1225）
// 草案证据（hundredthirty-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=17 为 stations 组
// 返回数组长度口径，样本前三条，非全部在轨物体明细；样本只收 objectName/
// objectId/noradCatId/epoch/meanMotion/eccentricity/inclination，不收
// RA_OF_ASC_NODE/ARG_OF_PERICENTER/MEAN_ANOMALY/BSTAR 完整根数明细；
// 许可 unchecked、商用不假设。
import {
  verifyCelestrakStationsCatalogDraft,
  type CelestrakStationsCatalogDraft,
} from './celestrak-stations-catalog-draft';
export type CelestrakStationsCatalogCard = Omit<CelestrakStationsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_NORAD_IDS = [25544, 36086, 48274];
export function validateCelestrakStationsCatalogCard(v: unknown): CelestrakStationsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('celestrak-stations card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('celestrak-stations card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as CelestrakStationsCatalogDraft;
  const r = verifyCelestrakStationsCatalogDraft(draft);
  if (!r.ok) throw new Error(`celestrak-stations card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'gp.php?GROUP=stations&FORMAT=json') {
    throw new Error('celestrak-stations query scope mismatch');
  }
  if (draft.totalResults !== 17) {
    throw new Error('celestrak-stations totalResults must stay 17 stations scope');
  }
  const ids = draft.entries.map((e) => e.noradCatId);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_NORAD_IDS)) {
    throw new Error('celestrak-stations entry norad ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['RA_OF_ASC_NODE', 'ARG_OF_PERICENTER', 'MEAN_ANOMALY', 'BSTAR']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`celestrak-stations entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('celestrak-stations fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { CelestrakStationsCatalogDraft };

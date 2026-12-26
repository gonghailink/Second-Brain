// 意义引擎第八十三门 OBIS 海洋生物多样性出现记录正式目录卡（CMD254·liudi-real-s3c5-1225）
// 草案证据（eightythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=3234173 为
// total scientificname=Gadus morhua 查询口径，样本为第一页三条，非全部
// OBIS 出现记录明细；样本只收 id/scientificName/datasetID/dateYear/
// basisOfRecord，不收精确坐标与 occurrenceID；许可未核，商用不假设。
import {
  verifyObisOccurrenceCatalogDraft,
  type ObisOccurrenceCatalogDraft,
} from './obis-occurrence-catalog-draft';
export type ObisCatalogCard = Omit<ObisOccurrenceCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const OBIS_TOTAL = 3234173;
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function validateObisCatalogCard(v: unknown): ObisCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('obis card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('obis card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ObisOccurrenceCatalogDraft;
  const r = verifyObisOccurrenceCatalogDraft(draft);
  if (!r.ok) throw new Error(`obis card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'scientificname=Gadus%20morhua&size=3') {
    throw new Error('obis query scope mismatch');
  }
  if (draft.totalResults !== OBIS_TOTAL) {
    throw new Error('obis totalResults must be 3234173');
  }
  for (const e of draft.entries) {
    if (!ID_RE.test(e.id)
      || !e.scientificName || !e.datasetID || !e.basisOfRecord
      || !Number.isInteger(e.dateYear)
      || 'decimalLatitude' in e || 'decimalLongitude' in e || 'occurrenceID' in e) {
      throw new Error('obis entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('obis fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ObisOccurrenceCatalogDraft };

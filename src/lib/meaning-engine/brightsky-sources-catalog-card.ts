// 意义引擎第二百零四门 Bright Sky DWD气象站源目录正式目录卡
// (CMD254·liudi-real-s2m72-1225)
// 草案证据原样升级 status，三 pending 不变。
// 接口未给总数字段，totalResults=null 不垫数，实查数组长 251
// 为抓取口径非稳定全集，样本前三非全部明细；样本只收
// id/dwdStationId/stationName，不收 lat/lon/height/distance/
// observation_type 明细；许可 unchecked、商用不假设。
import {
  verifyBrightskySourcesCatalogDraft,
  type BrightskySourcesCatalogDraft,
} from './brightsky-sources-catalog-draft';
export type BrightskySourcesCatalogCard = Omit<BrightskySourcesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = [348520, 6887, 2382];
export function validateBrightskySourcesCatalogCard(v: unknown): BrightskySourcesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('brightsky-sources card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('brightsky-sources card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as BrightskySourcesCatalogDraft;
  const r = verifyBrightskySourcesCatalogDraft(draft);
  if (!r.ok) throw new Error(`brightsky-sources card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('brightsky-sources totalResults must stay null (observed 251 is fetch scope, not corpus total)');
  }
  const keys = draft.entries.map((e) => e.id);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('brightsky-sources entry keys incomplete');
  }
  for (const e of draft.entries) {
    const rec = e as unknown as Record<string, unknown>;
    if ('lat' in rec || 'lon' in rec || 'height' in rec || 'distance' in rec || 'observation_type' in rec) {
      throw new Error('brightsky-sources entry must not carry lat/lon/height/distance/observation_type detail field');
    }
    if (typeof e.id !== 'number' || !e.dwdStationId || !e.stationName) {
      throw new Error('brightsky-sources entry field invalid');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('brightsky-sources fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { BrightskySourcesCatalogDraft };

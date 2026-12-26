// 意义引擎第九十三门 WoRMS 海洋物种名录正式目录卡（CMD254·liudi-real-s3d3-1225）
// 草案证据（ninetythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。响应数组 50 条（分页上限）、
// 未给总数，totalResults=null 诚实不垫数；name=Gadus like=true
// marine_only=true 查询口径，样本为第一页三条，非全部 WoRMS 名录明细；
// 样本只收 aphiaId/scientificName/authority/status/rank/family，
// 不收 url/citation/分类阶元全表；许可未核、商用不假设。
import {
  verifyWormsAphiaRecordsCatalogDraft,
  type WormsAphiaRecordsCatalogDraft,
} from './worms-aphia-records-catalog-draft';
export type WormsAphiaRecordsCatalogCard = Omit<WormsAphiaRecordsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateWormsAphiaRecordsCatalogCard(v: unknown): WormsAphiaRecordsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('worms-aphia-records card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('worms-aphia-records card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as WormsAphiaRecordsCatalogDraft;
  const r = verifyWormsAphiaRecordsCatalogDraft(draft);
  if (!r.ok) throw new Error(`worms-aphia-records card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'AphiaRecordsByName/Gadus?like=true&marine_only=true') {
    throw new Error('worms-aphia-records query scope mismatch');
  }
  if (draft.totalResults !== null) {
    throw new Error('worms-aphia-records totalResults must be null (no total given, not padded)');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.aphiaId) || e.aphiaId <= 0 || !e.scientificName || !e.authority
      || !e.status || !e.rank || !e.family
      || 'url' in e || 'citation' in e) {
      throw new Error('worms-aphia-records entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('worms-aphia-records fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { WormsAphiaRecordsCatalogDraft };

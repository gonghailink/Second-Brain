// 意义引擎第三十八门 TfL 伦敦地铁正式目录卡（CMD254·liudi-real-s2ap-1225）
// 草案证据（thirtyeighth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=11 为 tube 模式
// 线路清单口径，非全部 TfL 交通模式/线路；许可未核，商用不假设。
import {
  verifyTflTubeCatalogDraft,
  type TflTubeCatalogDraft,
} from './tfl-tube-catalog-draft';
export type TflTubeCatalogCard = Omit<TflTubeCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateTflTubeCatalogCard(v: unknown): TflTubeCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('tfl card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('tfl card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as TflTubeCatalogDraft;
  const r = verifyTflTubeCatalogDraft(draft);
  if (!r.ok) throw new Error(`tfl card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'Line Mode tube Status') {
    throw new Error('tfl query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.id || !e.name || e.modeName !== 'tube' || !e.statusSeverityDescription) {
      throw new Error('tfl entry identity incomplete');
    }
  }
  if (draft.totalResults !== 11) {
    throw new Error('tfl totalResults must stay 11 (tube mode line list scope)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('tfl fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { TflTubeCatalogDraft };

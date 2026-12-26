// 意义引擎第三十九门 EA 洪水预警正式目录卡（CMD254·liudi-real-s1au-1225）
// 草案证据（thirtyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=null：_limit=3 截断、
// 响应不回预警总数，非全部 EA 洪水预警/洪水区；许可未核（meta licence 仅源内），商用不假设。
import {
  verifyEaFloodsCatalogDraft,
  type EaFloodsCatalogDraft,
} from './ea-floods-catalog-draft';
export type EaFloodsCatalogCard = Omit<EaFloodsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateEaFloodsCatalogCard(v: unknown): EaFloodsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ea-floods card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ea-floods card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EaFloodsCatalogDraft;
  const r = verifyEaFloodsCatalogDraft(draft);
  if (!r.ok) throw new Error(`ea-floods card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'floods _limit=3') {
    throw new Error('ea-floods query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.floodAreaID || !e.description || !e.eaAreaName || !e.severity
      || typeof e.isTidal !== 'boolean' || !e.timeRaised) {
      throw new Error('ea-floods entry identity incomplete');
    }
  }
  if (draft.totalResults !== null) {
    throw new Error('ea-floods totalResults must stay null (_limit=3 truncated, no total returned)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ea-floods fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EaFloodsCatalogDraft };

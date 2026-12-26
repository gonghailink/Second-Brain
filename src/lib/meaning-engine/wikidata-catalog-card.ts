// 意义引擎第三十一门 Wikidata 正式目录卡（CMD254·liudi-real-s1am-1225）
// 草案证据（thirtyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=null：limit=3
// 截断、响应不回匹配总数，非全部 Wikidata 实体；许可未核，商用不假设。
import {
  verifyWikidataCatalogDraft,
  type WikidataCatalogDraft,
} from './wikidata-catalog-draft';
export type WikidataCatalogCard = Omit<WikidataCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateWikidataCatalogCard(v: unknown): WikidataCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('wikidata card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('wikidata card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as WikidataCatalogDraft;
  const r = verifyWikidataCatalogDraft(draft);
  if (!r.ok) throw new Error(`wikidata card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'wbsearchentities search=Albert Einstein language=en limit=3') {
    throw new Error('wikidata query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.id || !e.label || !e.description) throw new Error('wikidata entry identity incomplete');
  }
  if (draft.totalResults !== null) {
    throw new Error('wikidata totalResults must stay null (limit truncated, no total)');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('wikidata fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { WikidataCatalogDraft };

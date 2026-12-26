// 意义引擎第三十门 UK Police 正式目录卡（CMD254·liudi-real-s2ah-1225）
// 草案证据（thirtieth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=44 为
// /api/forces 返回警队清单口径，非全部英国警务数据/犯罪记录；许可未核，商用不假设。
import {
  verifyUkPoliceCatalogDraft,
  type UkPoliceCatalogDraft,
} from './uk-police-catalog-draft';
export type UkPoliceCatalogCard = Omit<UkPoliceCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateUkPoliceCatalogCard(v: unknown): UkPoliceCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('uk-police card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('uk-police card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as UkPoliceCatalogDraft;
  const r = verifyUkPoliceCatalogDraft(draft);
  if (!r.ok) throw new Error(`uk-police card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'forces list') {
    throw new Error('uk-police query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.id || !e.name) throw new Error('uk-police entry identity incomplete');
  }
  if (draft.totalResults < draft.sampleCount) {
    throw new Error('uk-police totalResults shrunk below sample');
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('uk-police fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { UkPoliceCatalogDraft };

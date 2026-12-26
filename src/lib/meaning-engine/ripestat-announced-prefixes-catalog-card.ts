// 意义引擎第四十二门 RIPEstat 公告前缀正式目录卡（CMD254·liudi-real-s1ay-1225）
// 草案证据（fortyseconddoor-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=8 为
// resource=AS3333 查询口径（低可见度路由已排除），非全部互联网路由/AS；
// 许可未核，商用不假设。
import {
  verifyRipestatCatalogDraft,
  type RipestatCatalogDraft,
} from './ripestat-announced-prefixes-catalog-draft';
export type RipestatCatalogCard = Omit<RipestatCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export function validateRipestatCatalogCard(v: unknown): RipestatCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ripestat card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ripestat card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as RipestatCatalogDraft;
  const r = verifyRipestatCatalogDraft(draft);
  if (!r.ok) throw new Error(`ripestat card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'announced-prefixes resource=AS3333') {
    throw new Error('ripestat query scope mismatch');
  }
  for (const e of draft.entries) {
    if (!e.prefix || !e.timelineStart || !e.timelineEnd
      || e.timelineStart >= e.timelineEnd) {
      throw new Error('ripestat entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ripestat fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { RipestatCatalogDraft };

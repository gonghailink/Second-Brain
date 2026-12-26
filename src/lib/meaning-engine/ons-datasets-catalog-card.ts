// 意义引擎第七十七门 英国国家统计局 ONS 数据集目录正式目录卡（CMD254·liudi-real-s6d2-1225）
// 草案证据（seventyseventh-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=339 为
// total_count 数据集目录口径，样本为第一页三条，非全部数据集明细；
// 样本只收 id/title/releaseFrequency/state/lastUpdated，
// 不收 contacts 联系人与 description；许可未核，商用不假设。
import {
  verifyOnsCatalogDraft,
  type OnsCatalogDraft,
} from './ons-datasets-catalog-draft';
export type OnsCatalogCard = Omit<OnsCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const ONS_TOTAL = 339;
const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}/;
export function validateOnsCatalogCard(v: unknown): OnsCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ons card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ons card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as OnsCatalogDraft;
  const r = verifyOnsCatalogDraft(draft);
  if (!r.ok) throw new Error(`ons card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'limit=3&offset=0') {
    throw new Error('ons query scope mismatch');
  }
  if (draft.totalResults !== ONS_TOTAL) {
    throw new Error('ons totalResults must be 339');
  }
  for (const e of draft.entries) {
    if (!ID_RE.test(e.id)
      || !e.title || !e.releaseFrequency || !e.state
      || !DATE_RE.test(e.lastUpdated)
      || 'contacts' in e || 'description' in e) {
      throw new Error('ons entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ons fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { OnsCatalogDraft };

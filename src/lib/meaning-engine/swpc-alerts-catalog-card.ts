// 意义引擎第七十四门 NOAA SWPC 空间天气警报正式目录卡（CMD254·liudi-real-s1c8-1225）
// 草案证据（seventyfourth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=66 为
// alerts.json 数组长度当前警报清单口径，样本为前三条，非全部警报明细；
// 样本只收 productId/issueDatetime/messageChars，不收 message 正文；
// 许可未核，商用不假设。
import {
  verifySwpcCatalogDraft,
  type SwpcCatalogDraft,
} from './swpc-alerts-catalog-draft';
export type SwpcCatalogCard = Omit<SwpcCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const SWPC_TOTAL = 66;
const PRODUCT_RE = /^[A-Z0-9]{3,8}$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}/;
export function validateSwpcCatalogCard(v: unknown): SwpcCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('swpc card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('swpc card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as SwpcCatalogDraft;
  const r = verifySwpcCatalogDraft(draft);
  if (!r.ok) throw new Error(`swpc card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'products/alerts.json') {
    throw new Error('swpc query scope mismatch');
  }
  if (draft.totalResults !== SWPC_TOTAL) {
    throw new Error('swpc totalResults must be 66');
  }
  for (const e of draft.entries) {
    if (!PRODUCT_RE.test(e.productId)
      || !DATE_RE.test(e.issueDatetime)
      || !Number.isInteger(e.messageChars)
      || e.messageChars <= 0
      || 'message' in e) {
      throw new Error('swpc entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('swpc fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { SwpcCatalogDraft };

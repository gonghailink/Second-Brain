// 意义引擎第九十九门 Frankfurter 货币清单正式目录卡（CMD254·liudi-real-s6f7-1225）
// 草案证据（ninetyninth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=30 为
// currencies 清单键数、全量返回映射口径，样本为清单前三条，非全部
// 货币明细/汇率；样本只收 code/name；许可未核、商用不假设。
import {
  verifyFrankfurterCurrenciesCatalogDraft,
  type FrankfurterCurrenciesCatalogDraft,
} from './frankfurter-currencies-catalog-draft';
export type FrankfurterCurrenciesCatalogCard = Omit<FrankfurterCurrenciesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const CODE_RE = /^[A-Z]{3}$/;
export function validateFrankfurterCurrenciesCatalogCard(v: unknown): FrankfurterCurrenciesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('frankfurter-currencies card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('frankfurter-currencies card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as FrankfurterCurrenciesCatalogDraft;
  const r = verifyFrankfurterCurrenciesCatalogDraft(draft);
  if (!r.ok) throw new Error(`frankfurter-currencies card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'currencies') {
    throw new Error('frankfurter-currencies query scope mismatch');
  }
  if (draft.totalResults !== 30) {
    throw new Error('frankfurter-currencies totalResults must be 30 (currencies list key count scope, not shrunk)');
  }
  for (const e of draft.entries) {
    if (!CODE_RE.test(e.code) || !e.name) {
      throw new Error('frankfurter-currencies entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('frankfurter-currencies fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { FrankfurterCurrenciesCatalogDraft };

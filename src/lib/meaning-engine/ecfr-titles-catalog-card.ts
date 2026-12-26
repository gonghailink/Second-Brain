// 意义引擎第七十一门 eCFR 联邦法规标题正式目录卡（CMD254·liudi-real-s2bv-1225）
// 草案证据（seventyfirst-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=50 为 titles
// 数组长度、CFR 标题清单口径，样本为前三条，非全部标题条文明细；样本只收
// number/name/latestAmendedOn/latestIssueDate/upToDateAsOf/reserved，
// 不收条文正文；许可未核，商用不假设。
import {
  verifyEcfrTitlesCatalogDraft,
  type EcfrTitlesCatalogDraft,
} from './ecfr-titles-catalog-draft';
export type EcfrTitlesCatalogCard = Omit<EcfrTitlesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const ECFR_TITLES_TOTAL = 50;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export function validateEcfrTitlesCatalogCard(v: unknown): EcfrTitlesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ecfr-titles card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ecfr-titles card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EcfrTitlesCatalogDraft;
  const r = verifyEcfrTitlesCatalogDraft(draft);
  if (!r.ok) throw new Error(`ecfr-titles card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'api/versioner/v1/titles.json') {
    throw new Error('ecfr-titles query scope mismatch');
  }
  if (draft.totalResults !== ECFR_TITLES_TOTAL) {
    throw new Error('ecfr-titles totalResults must be 50');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.number) || e.number <= 0
      || !e.name
      || (e.latestAmendedOn !== null && !DATE_RE.test(e.latestAmendedOn))
      || (e.latestIssueDate !== null && !DATE_RE.test(e.latestIssueDate))
      || (e.upToDateAsOf !== null && !DATE_RE.test(e.upToDateAsOf))
      || typeof e.reserved !== 'boolean'
      || 'text' in e
      || 'description' in e) {
      throw new Error('ecfr-titles entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ecfr-titles fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EcfrTitlesCatalogDraft };

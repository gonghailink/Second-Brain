// 意义引擎第一百六十八门 DEV.to 开发者文章目录正式目录卡
// (CMD254·liudi-real-s6k30-1225)
// 草案证据原样升级 status，三 pending 不变。接口回数组未给总数
// totalResults=null 不垫数，样本前三非全部明细；样本只收
// id/title/commentsCount/publicReactionsCount/publishedTimestamp，
// 不收 description/正文/作者/url；许可 unchecked、商用不假设。
import {
  verifyDevToArticlesCatalogDraft,
  type DevToArticlesCatalogDraft,
} from './devto-articles-catalog-draft';
export type DevToArticlesCatalogCard = Omit<DevToArticlesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [5331622, 5077195, 5342297];
export function validateDevToArticlesCatalogCard(v: unknown): DevToArticlesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('devto-articles card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('devto-articles card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as DevToArticlesCatalogDraft;
  const r = verifyDevToArticlesCatalogDraft(draft);
  if (!r.ok) throw new Error(`devto-articles card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== null) {
    throw new Error('devto-articles totalResults must stay null (no total given)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('devto-articles entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['description', 'body', 'user', 'url']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`devto-articles entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('devto-articles fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { DevToArticlesCatalogDraft };

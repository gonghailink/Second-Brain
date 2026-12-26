// 意义引擎第七十三门 Wikipedia 条目搜索正式目录卡（CMD254·liudi-real-s6c8-1225）
// 草案证据（seventythird-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=176726 为
// srsearch=climate 查询口径（searchinfo.totalhits），样本为第一页三条，
// 非全部条目明细；样本只收 pageid/title/size/wordcount/timestamp，
// 不收 snippet 正文；许可未核，商用不假设。
import {
  verifyWikipediaSearchCatalogDraft,
  type WikipediaSearchCatalogDraft,
} from './wikipedia-search-catalog-draft';
export type WikipediaSearchCatalogCard = Omit<WikipediaSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const WIKIPEDIA_SEARCH_TOTAL = 176726;
const TS_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/;
export function validateWikipediaSearchCatalogCard(v: unknown): WikipediaSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('wikipedia-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('wikipedia-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as WikipediaSearchCatalogDraft;
  const r = verifyWikipediaSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`wikipedia-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'list=search&srsearch=climate&srlimit=3') {
    throw new Error('wikipedia-search query scope mismatch');
  }
  if (draft.totalResults !== WIKIPEDIA_SEARCH_TOTAL) {
    throw new Error('wikipedia-search totalResults must be 176726');
  }
  for (const e of draft.entries) {
    if (!Number.isInteger(e.pageid)
      || e.pageid <= 0
      || !e.title
      || !(e.size >= 0)
      || !(e.wordcount >= 0)
      || !TS_RE.test(e.timestamp)
      || 'snippet' in e) {
      throw new Error('wikipedia-search entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('wikipedia-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { WikipediaSearchCatalogDraft };

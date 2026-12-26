// 意义引擎第一百六十一门 EOL 生命百科分类搜索目录正式目录卡
// (CMD254·liudi-real-s1m17-1225)
// 草案证据（hundredsixtyone-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口明示 totalResults=155，明标查询
// Panthera leo 命中口径、非 EOL 全集，样本前三条非全部明细；
// 样本只收 id/title，不收 link/content 摘要；许可 unchecked、
// 商用不假设。
import {
  verifyEolCatalogDraft,
  type EolCatalogDraft,
} from './eol-search-catalog-draft';
export type EolCatalogCard = Omit<EolCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_IDS = [1270491, 1270487, 328672];
export function validateEolCatalogCard(v: unknown): EolCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('eol-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('eol-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EolCatalogDraft;
  const r = verifyEolCatalogDraft(draft);
  if (!r.ok) throw new Error(`eol-search card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 155) {
    throw new Error('eol-search totalResults must stay 155 (query scope)');
  }
  const ids = draft.entries.map((e) => e.id);
  if (JSON.stringify(ids) !== JSON.stringify(EXPECTED_IDS)) {
    throw new Error('eol-search entry ids incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['link', 'content']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`eol-search entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('eol-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EolCatalogDraft };

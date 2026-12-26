// 意义引擎第一百五十五门 Reactome 通路搜索正式目录卡
// (CMD254·liudi-real-s2m13-1225)
// 草案证据（hundredfiftyfive-door-catalog-draft-20261225.json）原样升级
// status，三 pending 不变。接口 numberOfMatches=905 为 query=apoptosis
// species=Homo sapiens 全分组命中口径、非 Reactome 全集，Pathway 分组
// entriesCount=194，样本前三条 Pathway 非全部明细；样本只收
// stId/name/type/species（高亮标记已剥离），不收 summation/
// interactors/participants 明细；许可 unchecked、商用不假设。
import {
  verifyReactomeCatalogDraft,
  type ReactomeCatalogDraft,
} from './reactome-search-catalog-draft';
export type ReactomeCatalogCard = Omit<ReactomeCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_KEYS = ['R-HSA-109581', 'R-HSA-169911', 'R-HSA-9635465'];
export function validateReactomeCatalogCard(v: unknown): ReactomeCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('reactome-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('reactome-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as ReactomeCatalogDraft;
  const r = verifyReactomeCatalogDraft(draft);
  if (!r.ok) throw new Error(`reactome-search card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'apoptosis Homo sapiens') {
    throw new Error('reactome-search query scope mismatch');
  }
  if (draft.totalResults !== 905) {
    throw new Error('reactome-search totalResults must stay 905 query-match scope');
  }
  const keys = draft.entries.map((e) => e.stId);
  if (JSON.stringify(keys) !== JSON.stringify(EXPECTED_KEYS)) {
    throw new Error('reactome-search entry keys incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['summation', 'interactors', 'participants']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`reactome-search entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('reactome-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { ReactomeCatalogDraft };

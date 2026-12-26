// 意义引擎第一百七十五门 HGNC 人类基因符号检索正式目录卡
// (CMD254·liudi-real-s3k37-1225)
// 草案证据原样升级 status,三 pending 不变。接口明示 numFound=5,
// 明标 symbol=BRCA* 检索口径、非 HGNC 全集,样本前三非全部明细;
// 样本只收 symbol/hgncId/score,不收基因全名/位点/别名/外部 ID;
// 许可 unchecked、商用不假设。
import {
  verifyHgncSymbolSearchCatalogDraft,
  type HgncSymbolSearchCatalogDraft,
} from './hgnc-symbol-search-catalog-draft';
export type HgncSymbolSearchCatalogCard = Omit<HgncSymbolSearchCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
const EXPECTED_SYMBOLS = ['BRCA1', 'BRCA1-OT1', 'BRCA1P1'];
export function validateHgncSymbolSearchCatalogCard(v: unknown): HgncSymbolSearchCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('hgnc-symbol-search card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('hgnc-symbol-search card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as HgncSymbolSearchCatalogDraft;
  const r = verifyHgncSymbolSearchCatalogDraft(draft);
  if (!r.ok) throw new Error(`hgnc-symbol-search card invalid: ${r.errors.join(',')}`);
  if (draft.totalResults !== 5) {
    throw new Error('hgnc-symbol-search totalResults must stay 5 (BRCA* search scope)');
  }
  const symbols = draft.entries.map((e) => e.symbol);
  if (JSON.stringify(symbols) !== JSON.stringify(EXPECTED_SYMBOLS)) {
    throw new Error('hgnc-symbol-search entry symbols incomplete');
  }
  for (const e of draft.entries) {
    for (const banned of ['name', 'location', 'alias_symbol', 'uniprot_ids']) {
      if (banned in (e as unknown as Record<string, unknown>)) {
        throw new Error(`hgnc-symbol-search entry must not carry ${banned}`);
      }
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('hgnc-symbol-search fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { HgncSymbolSearchCatalogDraft };

// 意义引擎第六十五门 EBI OLS 本体注册表正式目录卡（CMD254·liudi-real-s6c0-1225）
// 草案证据（sixtyfifth-door-catalog-draft-20261225.json）原样升级 status，
// 三 pending 不变，不冒充送判/八维/真读已通。totalResults=296 为
// page.totalElements 本体注册表清单口径，样本为第一页三条，非全部本体
// 明细展开；样本只收 ontologyId/title/preferredPrefix/version/status/homepage，
// 不收 description 长文与 fileLocation；许可未核，商用不假设。
import {
  verifyEbiOlsOntologiesCatalogDraft,
  type EbiOlsOntologiesCatalogDraft,
} from './ebi-ols-ontologies-catalog-draft';
export type EbiOlsOntologiesCatalogCard = Omit<EbiOlsOntologiesCatalogDraft, 'status'> & {
  status: 'catalog-registered-not-sent';
};
export const EBI_OLS_ONTOLOGIES_TOTAL = 296;
export function validateEbiOlsOntologiesCatalogCard(v: unknown): EbiOlsOntologiesCatalogCard {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    throw new Error('ebi-ols-ontologies card not object');
  }
  const c = v as Record<string, unknown>;
  if (c.status !== 'catalog-registered-not-sent') {
    throw new Error('ebi-ols-ontologies card status invalid');
  }
  const draft = { ...c, status: 'draft-not-sent' } as unknown as EbiOlsOntologiesCatalogDraft;
  const r = verifyEbiOlsOntologiesCatalogDraft(draft);
  if (!r.ok) throw new Error(`ebi-ols-ontologies card invalid: ${r.errors.join(',')}`);
  if (draft.query !== 'ontologies?size=3') {
    throw new Error('ebi-ols-ontologies query scope mismatch');
  }
  if (draft.totalResults !== EBI_OLS_ONTOLOGIES_TOTAL) {
    throw new Error('ebi-ols-ontologies totalResults must be 296');
  }
  for (const e of draft.entries) {
    if (!/^[a-z0-9_-]+$/.test(e.ontologyId)
      || !e.title
      || !/^[A-Za-z0-9_-]+$/.test(e.preferredPrefix)
      || (e.version !== null && !e.version)
      || !e.status
      || !e.homepage.startsWith('http')
      || 'description' in e
      || 'fileLocation' in e) {
      throw new Error('ebi-ols-ontologies entry identity incomplete');
    }
  }
  if (Number.isNaN(Date.parse(draft.fetchedAt))) {
    throw new Error('ebi-ols-ontologies fetchedAt invalid');
  }
  return { ...draft, status: 'catalog-registered-not-sent' };
}
export type { EbiOlsOntologiesCatalogDraft };

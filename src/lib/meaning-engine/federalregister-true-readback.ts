// Federal Register 真读回读校验（CMD254·liudi-real-s6w-1225）
// 逐 document_number 官方 api/v1/documents/{n}.json 真抓，
// 目录卡全字段（title/type/date/agency/citation/htmlUrl）match 3/3。
import type { FederalRegisterCatalogCard } from './federalregister-catalog-card';
import type { FederalRegisterEntry } from './federalregister-catalog-draft';
export interface FederalRegisterReadbackEntry extends FederalRegisterEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface FederalRegisterTrueReadback { source: 'federal-register-documents'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: FederalRegisterReadbackEntry[]; accepted: false; price: null; }
export function validateFederalRegisterTrueReadback(card: FederalRegisterCatalogCard, rb: any): FederalRegisterTrueReadback {
  if (!rb || rb.source !== 'federal-register-documents' || rb.trueReadback !== 'done') throw new Error('federalregister readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('federalregister readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('federalregister readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.documentNumber !== c.documentNumber || e.title !== c.title || e.type !== c.type || e.publicationDate !== c.publicationDate || e.agencyId !== c.agencyId || e.agencyName !== c.agencyName || e.agencySlug !== c.agencySlug || e.citation !== c.citation || e.htmlUrl !== c.htmlUrl || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`federalregister readback entry mismatch ${e.documentNumber}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('federalregister readback accepted/price');
  return rb as FederalRegisterTrueReadback;
}

// EBI OLS 真读回读校验（CMD254·liudi-real-s6c1-1225）
// 逐本体官方 /ols4/api/ontologies/{id} 真抓 3/3 HTTP200，
// ontologyId/title/preferredPrefix/version/status/homepage 与目录卡
// match 3/3；清单复抓 sha 与目录卡全等、totalResults=296
// (page.totalElements 本体注册表清单口径，样本第一页三条非全部
// 本体明细)；样本不收 description/fileLocation。
import type { EbiOlsOntologiesCatalogCard } from './ebi-ols-ontologies-catalog-card';
export interface EbiOlsReadbackEntry { ontologyId: string; title: string; preferredPrefix: string; version: string | null; status: string; homepage: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EbiOlsTrueReadback { source: 'ebi-ols-ontologies'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: EbiOlsReadbackEntry[]; accepted: false; price: null; }
export function validateEbiOlsTrueReadback(card: EbiOlsOntologiesCatalogCard, rb: any): EbiOlsTrueReadback {
  if (!rb || rb.source !== 'ebi-ols-ontologies' || rb.trueReadback !== 'done') throw new Error('ebi-ols readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('ebi-ols readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 296 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ebi-ols readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.ontologyId !== c.ontologyId || e.title !== c.title || e.preferredPrefix !== c.preferredPrefix || e.version !== c.version || e.status !== c.status || e.homepage !== c.homepage || 'description' in e || 'fileLocation' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`ebi-ols readback entry mismatch ${e.ontologyId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ebi-ols readback accepted/price');
  return rb as EbiOlsTrueReadback;
}

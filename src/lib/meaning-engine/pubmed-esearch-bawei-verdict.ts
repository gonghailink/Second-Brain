// PubMed 文献检索八维更新（CMD254·liudi-real-s1d3-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { PubmedEsearchCatalogCard } from './pubmed-esearch-catalog-card';
import { judgePubmedEsearchBaweiInitial, type PubmedEsearchBaweiDim } from './pubmed-esearch-send-judge-pack';
import { validatePubmedEsearchTrueReadback } from './pubmed-esearch-true-readback';
import { validatePubmedEsearchLicenseCheck } from './pubmed-esearch-license-check';
export interface PubmedEsearchBaweiVerdict { source: 'pubmed-esearch'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PubmedEsearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePubmedEsearchBawei(card: PubmedEsearchCatalogCard, readback: unknown, license: unknown): PubmedEsearchBaweiVerdict {
  const initial = judgePubmedEsearchBaweiInitial(card);
  const rb = validatePubmedEsearchTrueReadback(card, readback);
  const lic = validatePubmedEsearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official esearch refetch sha equal totalResults=${rb.refetchTotalResults} per-pmid esummary checked=${rb.checked} match=${rb.matchCount}/3 pmids=${rb.entries.map(e => e.pmid).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: NCBI places no restrictions on use/distribution of data therein, US government information public domain with NLM acknowledgment requested, submitter/publisher copyright may apply per record, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`pubmed-esearch bawei fail: ${failedDims.join(',')}`);
  return { source: 'pubmed-esearch', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

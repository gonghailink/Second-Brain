// UniProt 八维更新（CMD254·liudi-real-s6aj-1225）：真读+许可+机构补维后
// 8pass/0pending。commercialAll=false（CC BY 4.0 但专利/其它权利免责）单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { UniprotCatalogCard } from './uniprot-catalog-card';
import { judgeUniprotBaweiInitial, type UniprotBaweiDim } from './uniprot-send-judge-pack';
import { validateUniprotTrueReadback } from './uniprot-true-readback';
import { validateUniprotLicenseCheck } from './uniprot-license-check';
export interface UniprotBaweiVerdict { source: 'uniprot'; cmd: 'CMD20261225254'; catalogSha256: string; dims: UniprotBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeUniprotBawei(card: UniprotCatalogCard, readback: unknown, license: unknown): UniprotBaweiVerdict {
  const initial = judgeUniprotBaweiInitial(card);
  const rb = validateUniprotTrueReadback(card, readback);
  const lic = validateUniprotLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-accession refetch checked=${rb.checked} match=${rb.matchCount}/3 accessions=${rb.entries.map(e => e.accession).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `UniProt CC BY 4.0 checked-restricted commercialAll=false attributionRequired=true pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} (rest.uniprot.org/help/about)`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`uniprot bawei fail: ${failedDims.join(',')}`);
  return { source: 'uniprot', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

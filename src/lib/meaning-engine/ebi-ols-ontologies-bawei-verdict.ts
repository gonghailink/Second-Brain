// EBI OLS 八维更新（CMD254·liudi-real-s6c1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（逐本体所有者许可为准）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { EbiOlsOntologiesCatalogCard } from './ebi-ols-ontologies-catalog-card';
import { judgeEbiOlsBaweiInitial, type EbiOlsBaweiDim } from './ebi-ols-ontologies-send-judge-pack';
import { validateEbiOlsTrueReadback } from './ebi-ols-ontologies-true-readback';
import { validateEbiOlsLicenseCheck } from './ebi-ols-ontologies-license-check';
export interface EbiOlsBaweiVerdict { source: 'ebi-ols-ontologies'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EbiOlsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEbiOlsBawei(card: EbiOlsOntologiesCatalogCard, readback: unknown, license: unknown): EbiOlsBaweiVerdict {
  const initial = judgeEbiOlsBaweiInitial(card);
  const rb = validateEbiOlsTrueReadback(card, readback);
  const lic = validateEbiOlsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official per-ontology refetch checked=${rb.checked} match=${rb.matchCount}/3 list refetch sha identical ids=${rb.entries.map(e => e.ontologyId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: EMBL-EBI no additional restriction beyond data owner, per-ontology licence governs, attribution expected; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ebi-ols bawei fail: ${failedDims.join(',')}`);
  return { source: 'ebi-ols-ontologies', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

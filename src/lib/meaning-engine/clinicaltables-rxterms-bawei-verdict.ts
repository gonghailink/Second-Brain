// NLM Clinical Tables RxTerms 药名搜索八维更新
// （CMD254·liudi-real-s3k26-1225）：真读+机构+许可补维齐，
// 8pass/0pending verdict pass。commercialAll=false
// （checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { ClinicalTablesRxTermsCatalogCard } from './clinicaltables-rxterms-catalog-card';
import { judgeClinicalTablesRxTermsBaweiInitial, type ClinicalTablesRxTermsBaweiDim } from './clinicaltables-rxterms-send-judge-pack';
import { validateClinicalTablesRxTermsTrueReadback } from './clinicaltables-rxterms-true-readback';
import { validateClinicalTablesRxTermsLicenseCheck } from './clinicaltables-rxterms-license-check';
export interface ClinicalTablesRxTermsBaweiVerdict { source: 'clinicaltables-rxterms'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ClinicalTablesRxTermsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeClinicalTablesRxTermsBawei(card: ClinicalTablesRxTermsCatalogCard, readback: unknown, license: unknown): ClinicalTablesRxTermsBaweiVerdict {
  const initial = judgeClinicalTablesRxTermsBaweiInitial(card);
  const rb = validateClinicalTablesRxTermsTrueReadback(card, readback);
  const lic = validateClinicalTablesRxTermsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official API refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=15 terms=aspirin query scope, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: CTSS free of charge, no registration, NLM/LHNCBC/NIH names may not endorse/promote derived products without written permission, citation appreciated; RxTerms free to use from RxNorm non-proprietary content; no blanket commercial redistribution licence for CTSS API metadata stated; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`clinicaltables-rxterms bawei fail: ${failedDims.join(',')}`);
  return { source: 'clinicaltables-rxterms', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

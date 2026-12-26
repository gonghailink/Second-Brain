// Federal Register 八维更新（CMD254·liudi-real-s6w-1225）：真读+许可补维后 8pass/0pending。
// commercialAll=true（1 CFR 2.6）单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { FederalRegisterCatalogCard } from './federalregister-catalog-card';
import { judgeFederalRegisterBaweiInitial, type FederalRegisterBaweiDim } from './federalregister-send-judge-pack';
import { validateFederalRegisterTrueReadback } from './federalregister-true-readback';
import { validateFederalRegisterLicenseCheck } from './federalregister-license-check';
export interface FederalRegisterBaweiVerdict { source: 'federal-register-documents'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FederalRegisterBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFederalRegisterBawei(card: FederalRegisterCatalogCard, readback: unknown, license: unknown): FederalRegisterBaweiVerdict {
  const initial = judgeFederalRegisterBaweiInitial(card);
  const rb = validateFederalRegisterTrueReadback(card, readback);
  const lic = validateFederalRegisterLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-document_number refetch checked=${rb.checked} match=${rb.matchCount}/3 docs=${rb.entries.map(e => e.documentNumber).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `1 CFR 2.6 unrestricted reproduce/republish commercialAll=true attributionRequired=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`federalregister bawei fail: ${failedDims.join(',')}`);
  return { source: 'federal-register-documents', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

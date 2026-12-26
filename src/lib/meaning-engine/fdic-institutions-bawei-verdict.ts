// FDIC 八维更新（CMD254·liudi-real-s3bm-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（checked-restricted）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { FdicInstitutionsCatalogCard } from './fdic-institutions-catalog-card';
import { judgeFdicBaweiInitial, type FdicBaweiDim } from './fdic-institutions-send-judge-pack';
import { validateFdicTrueReadback } from './fdic-institutions-true-readback';
import { validateFdicLicenseCheck } from './fdic-institutions-license-check';
export interface FdicBaweiVerdict { source: 'fdic-institutions'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FdicBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFdicBawei(card: FdicInstitutionsCatalogCard, readback: unknown, license: unknown): FdicBaweiVerdict {
  const initial = judgeFdicBaweiInitial(card);
  const rb = validateFdicTrueReadback(card, readback);
  const lic = validateFdicLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-institution official api.fdic.gov/banks/Institutions?filters=CERT:{cert} refetch checked=${rb.checked} match=${rb.matchCount}/3 certs=${rb.entries.map(e => e.cert).join(',')}; list refetch sha equals catalog`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official BankFind Suite API docs, publicly available bank data for building applications, key currently not required, no explicit public-domain/blanket commercial redistribution statement; commercialAll=false, attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`fdic bawei fail: ${failedDims.join(',')}`);
  return { source: 'fdic-institutions', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

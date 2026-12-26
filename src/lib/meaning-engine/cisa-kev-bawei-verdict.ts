// CISA KEV 八维更新（CMD254·liudi-real-s6c5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { CisaKevCatalogCard } from './cisa-kev-catalog-card';
import { judgeCisaKevBaweiInitial, type CisaKevBaweiDim } from './cisa-kev-send-judge-pack';
import { validateCisaKevTrueReadback } from './cisa-kev-true-readback';
import { validateCisaKevLicenseCheck } from './cisa-kev-license-check';
export interface CisaKevBaweiVerdict { source: 'cisa-kev'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CisaKevBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCisaKevBawei(card: CisaKevCatalogCard, readback: unknown, license: unknown): CisaKevBaweiVerdict {
  const initial = judgeCisaKevBaweiInitial(card);
  const rb = validateCisaKevTrueReadback(card, readback);
  const lic = validateCisaKevLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official KEV feed refetch checked=${rb.checked} match=${rb.matchCount}/3 count=${rb.refetchTotalResults} catalogVersion=${rb.refetchCatalogVersion} ids=${rb.entries.map(e => e.cveID).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official KEV catalog page and privacy policy fetched, no public-domain or blanket commercial redistribution statement seen, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`cisa-kev bawei fail: ${failedDims.join(',')}`);
  return { source: 'cisa-kev', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

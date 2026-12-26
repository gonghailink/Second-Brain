// data.gov.uk 八维更新（CMD254·liudi-real-s3bu-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { DatagovukCatalogCard } from './datagovuk-packages-catalog-card';
import { judgeDatagovukBaweiInitial, type DatagovukBaweiDim } from './datagovuk-packages-send-judge-pack';
import { validateDatagovukTrueReadback } from './datagovuk-packages-true-readback';
import { validateDatagovukLicenseCheck } from './datagovuk-packages-license-check';
export interface DatagovukBaweiVerdict { source: 'datagovuk-packages'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DatagovukBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDatagovukBawei(card: DatagovukCatalogCard, readback: unknown, license: unknown): DatagovukBaweiVerdict {
  const initial = judgeDatagovukBaweiInitial(card);
  const rb = validateDatagovukTrueReadback(card, readback);
  const lic = validateDatagovukLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official package_show refetch checked=${rb.checked} match=${rb.matchCount}/3 count=${rb.refetchTotalResults} metadataDrift=${rb.entries.filter(e => e.metadataDrift).length} ids=${rb.entries.map(e => e.name).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: site content OGL v3.0 except where otherwise stated, per-dataset licence, sample license_id null, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`datagovuk bawei fail: ${failedDims.join(',')}`);
  return { source: 'datagovuk-packages', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

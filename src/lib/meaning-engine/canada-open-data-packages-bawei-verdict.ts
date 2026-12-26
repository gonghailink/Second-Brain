// Canada Open Government 数据集八维更新
// （CMD254·liudi-real-s1f4-1225）：真读+机构+许可补维齐，
// 8pass/0pending verdict pass。commercialAll=true 仅
// ca-ogl-lgo 许可数据集口径、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { CanadaOpenDataPackagesCatalogCard } from './canada-open-data-packages-catalog-card';
import { judgeCanadaOpenDataPackagesBaweiInitial, type CanadaOpenDataPackagesBaweiDim } from './canada-open-data-packages-send-judge-pack';
import { validateCanadaOpenDataPackagesTrueReadback } from './canada-open-data-packages-true-readback';
import { validateCanadaOpenDataPackagesLicenseCheck } from './canada-open-data-packages-license-check';
export interface CanadaOpenDataPackagesBaweiVerdict { source: 'canada-open-data-packages'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CanadaOpenDataPackagesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCanadaOpenDataPackagesBawei(card: CanadaOpenDataPackagesCatalogCard, readback: unknown, license: unknown): CanadaOpenDataPackagesBaweiVerdict {
  const initial = judgeCanadaOpenDataPackagesBaweiInitial(card);
  const rb = validateCanadaOpenDataPackagesTrueReadback(card, readback);
  const lic = validateCanadaOpenDataPackagesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official package_search refetch sha equal totalResults=${rb.refetchTotalResults} per-package package_show checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Open Government Licence - Canada grants use including for commercial purposes with source acknowledgement; commercialAll=true ca-ogl-lgo datasets only attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`canada-open-data-packages bawei fail: ${failedDims.join(',')}`);
  return { source: 'canada-open-data-packages', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

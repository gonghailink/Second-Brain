// PyPI 包元数据八维更新（CMD254·liudi-real-s6k19-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { PypiCatalogCard } from './pypi-package-catalog-card';
import { judgePypiBaweiInitial, type PypiBaweiDim } from './pypi-package-send-judge-pack';
import { validatePypiTrueReadback } from './pypi-package-true-readback';
import { validatePypiLicenseCheck } from './pypi-package-license-check';
export interface PypiBaweiVerdict { source: 'pypi-package'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PypiBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePypiBawei(card: PypiCatalogCard, readback: unknown, license: unknown): PypiBaweiVerdict {
  const initial = judgePypiBaweiInitial(card);
  const rb = validatePypiTrueReadback(card, readback);
  const lic = validatePypiLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/1 sha identical totalResults=null single-package interface gives no registry total`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: per-package Included License per official PyPI Terms of Use, no blanket metadata commercial redistribution licence; commercialAll=false attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`pypi bawei fail: ${failedDims.join(',')}`);
  return { source: 'pypi-package', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

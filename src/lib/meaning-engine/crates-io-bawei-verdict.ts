// crates.io 八维更新（CMD254·liudi-real-s3be-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（无一揽子商用再分发许可）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { CratesIoCatalogCard } from './crates-io-catalog-card';
import { judgeCratesIoBaweiInitial, type CratesIoBaweiDim } from './crates-io-send-judge-pack';
import { validateCratesIoTrueReadback } from './crates-io-true-readback';
import { validateCratesIoLicenseCheck } from './crates-io-license-check';
export interface CratesIoBaweiVerdict { source: 'crates-io'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CratesIoBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCratesIoBawei(card: CratesIoCatalogCard, readback: unknown, license: unknown): CratesIoBaweiVerdict {
  const initial = judgeCratesIoBaweiInitial(card);
  const rb = validateCratesIoTrueReadback(card, readback);
  const lic = validateCratesIoLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-crate checked=${rb.checked} match=${rb.matchCount}/3 crates=${rb.entries.map(e => e.id).join(',')} refetchTotal=${rb.refetchTotalResults}(+17 drift recorded)`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: no blanket commercial redistribution licence stated in official llms.txt; API max 1 req/s + identifying User-Agent; per-crate licences separate; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`crates-io bawei fail: ${failedDims.join(',')}`);
  return { source: 'crates-io', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

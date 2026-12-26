// CDC NCHS 死亡统计八维更新（CMD254·liudi-real-s3ac-1225）：
// 机构归属（NCHS/DVS 官方元数据）+许可（USGOV_WORKS）+真读（3/3）补维后 8pass/0pending。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { CdcMortalityCatalogCard } from './cdc-mortality-catalog-card';
import { judgeCdcBaweiInitial, type CdcBaweiDim } from './cdc-mortality-send-judge-pack';
import { validateCdcTrueReadback } from './cdc-mortality-true-readback';
import { validateCdcLicenseCheck } from './cdc-mortality-license-check';
export interface CdcBaweiVerdict { source: 'cdc-nchs-mortality'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CdcBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCdcBawei(card: CdcMortalityCatalogCard, readback: unknown, license: unknown): CdcBaweiVerdict {
  const initial = judgeCdcBaweiInitial(card);
  const rb = validateCdcTrueReadback(card, readback);
  const lic = validateCdcLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `official dataset metadata attribution=${lic.attribution} publisher=${lic.publisher} dataset=${lic.datasetId}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `licenseId=USGOV_WORKS checked-us-government-work, attributionRequired=true, commercialAll=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-entry refetch checked=${rb.checked} match=${rb.matchCount}/3 causes=${rb.entries.map(e => e.causeName).join(',')}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`cdc bawei fail: ${failedDims.join(',')}`);
  return { source: 'cdc-nchs-mortality', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

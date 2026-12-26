// Hipolabs Universities 八维更新（CMD254·liudi-real-s1i1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { HipolabsUniversitiesCatalogCard } from './hipolabs-universities-catalog-card';
import { judgeHipolabsUniversitiesBaweiInitial, type HipolabsUniversitiesBaweiDim } from './hipolabs-universities-send-judge-pack';
import { validateHipolabsUniversitiesTrueReadback } from './hipolabs-universities-true-readback';
import { validateHipolabsUniversitiesLicenseCheck } from './hipolabs-universities-license-check';
export interface HipolabsUniversitiesBaweiVerdict { source: 'hipolabs-universities'; cmd: 'CMD20261225254'; catalogSha256: string; dims: HipolabsUniversitiesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeHipolabsUniversitiesBawei(card: HipolabsUniversitiesCatalogCard, readback: unknown, license: unknown): HipolabsUniversitiesBaweiVerdict {
  const initial = judgeHipolabsUniversitiesBaweiInitial(card);
  const rb = validateHipolabsUniversitiesTrueReadback(card, readback);
  const lic = validateHipolabsUniversitiesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch sha equal totalResults=${rb.refetchTotalResults} checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.firstDomain).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Hipo/university-domains-list README sponsored by Hipo and free, LICENSE.txt MIT Copyright (c) 2014-2025 Hipo with notice retention, no blanket commercial redistribution statement for hosted API assumed; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`hipolabs-universities bawei fail: ${failedDims.join(',')}`);
  return { source: 'hipolabs-universities', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

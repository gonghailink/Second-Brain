// OBIS 海洋生物多样性出现记录八维更新（CMD254·liudi-real-s3c6-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { ObisCatalogCard } from './obis-occurrence-catalog-card';
import { judgeObisBaweiInitial, type ObisBaweiDim } from './obis-occurrence-send-judge-pack';
import { validateObisTrueReadback } from './obis-occurrence-true-readback';
import { validateObisLicenseCheck } from './obis-occurrence-license-check';
export interface ObisBaweiVerdict { source: 'obis-occurrence'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ObisBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeObisBawei(card: ObisCatalogCard, readback: unknown, license: unknown): ObisBaweiVerdict {
  const initial = judgeObisBaweiInitial(card);
  const rb = validateObisTrueReadback(card, readback);
  const lic = validateObisLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official occurrence refetch sha equal totalResults=${rb.refetchTotalResults} per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: most data CC BY 4.0, some datasets CC BY-NC/CC BY-NC-ND/CC BY-SA, verify licence per dataset, cite sources and OBIS, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`obis-occurrence bawei fail: ${failedDims.join(',')}`);
  return { source: 'obis-occurrence', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

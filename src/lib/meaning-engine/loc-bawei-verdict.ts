// LOC 八维更新（CMD254·liudi-real-s2w-1225）：真读+许可+机构补维后 8pass/0pending。
// commercialAll=false（权利一般不在 LOC）单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { LocCatalogCard } from './loc-catalog-card';
import { judgeLocBaweiInitial, type LocBaweiDim } from './loc-send-judge-pack';
import { validateLocTrueReadback } from './loc-true-readback';
import { validateLocLicenseCheck } from './loc-license-check';
export interface LocBaweiVerdict { source: 'loc-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: LocBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeLocBawei(card: LocCatalogCard, readback: unknown, license: unknown): LocBaweiVerdict {
  const initial = judgeLocBaweiInitial(card);
  const rb = validateLocTrueReadback(card, readback);
  const lic = validateLocLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-item refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `loc.gov/legal checked-restricted commercialAll=false page sha=${lic.pages[0].sha256}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institutions=${rb.entries.map(e => e.institution).join(' | ')} contributors=${rb.entries.map(e => e.contributors.join('+') || 'page').join(',')}`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`loc bawei fail: ${failedDims.join(',')}`);
  return { source: 'loc-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

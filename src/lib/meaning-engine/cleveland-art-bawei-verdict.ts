// Cleveland Museum of Art 八维更新（CMD254·liudi-real-s3ak-1225）：
// 真读+许可+机构补维后 8pass/0pending。commercialAll=true 仅本源 CC0
// 范围单列（商标不含、非全部馆藏）；sendJudge 未送达恒 pending，pass≠闭环。
import type { ClevelandArtCatalogCard } from './cleveland-art-catalog-card';
import { judgeClevelandArtBaweiInitial, type ClevelandArtBaweiDim } from './cleveland-art-send-judge-pack';
import { validateClevelandArtTrueReadback } from './cleveland-art-true-readback';
import { validateClevelandArtLicenseCheck } from './cleveland-art-license-check';
export interface ClevelandArtBaweiVerdict { source: 'cleveland-museum-of-art'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ClevelandArtBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeClevelandArtBawei(card: ClevelandArtCatalogCard, readback: unknown, license: unknown): ClevelandArtBaweiVerdict {
  const initial = judgeClevelandArtBaweiInitial(card);
  const rb = validateClevelandArtTrueReadback(card, readback);
  const lic = validateClevelandArtLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-id refetch checked=${rb.checked} match=${rb.matchCount}/3 accessions=${rb.entries.map(e => e.accessionNumber).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: `CMA Open Access CC0 checked commercialAll=true(source-only) attributionRequired=false pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} (clevelandart.org/open-access)`, missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`cleveland-art bawei fail: ${failedDims.join(',')}`);
  return { source: 'cleveland-museum-of-art', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

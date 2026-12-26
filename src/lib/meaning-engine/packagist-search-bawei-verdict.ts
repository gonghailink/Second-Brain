// Packagist 包搜索八维更新（CMD254·liudi-real-s6e1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { PackagistSearchCatalogCard } from './packagist-search-catalog-card';
import { judgePackagistSearchBaweiInitial, type PackagistSearchBaweiDim } from './packagist-search-send-judge-pack';
import { validatePackagistSearchTrueReadback } from './packagist-search-true-readback';
import { validatePackagistSearchLicenseCheck } from './packagist-search-license-check';
export interface PackagistSearchBaweiVerdict { source: 'packagist-search'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PackagistSearchBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePackagistSearchBawei(card: PackagistSearchCatalogCard, readback: unknown, license: unknown): PackagistSearchBaweiVerdict {
  const initial = judgePackagistSearchBaweiInitial(card);
  const rb = validatePackagistSearchTrueReadback(card, readback);
  const lic = validatePackagistSearchLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official search refetch sha equal totalResults=${rb.refetchTotalResults} per-package checked=${rb.checked} match=${rb.matchCount}/3 names=${rb.entries.map(e => e.name).join(',')} downloadsDrift=${rb.entries.map(e => e.downloadsDrift).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: no blanket commercial redistribution of registry data, package licences per package, API best practices stated, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`packagist-search bawei fail: ${failedDims.join(',')}`);
  return { source: 'packagist-search', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

// Gutendex 书目检索八维更新（CMD254·liudi-real-s1e5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { GutendexCatalogCard } from './gutendex-books-catalog-card';
import { judgeGutendexBaweiInitial, type GutendexBaweiDim } from './gutendex-books-send-judge-pack';
import { validateGutendexTrueReadback } from './gutendex-books-true-readback';
import { validateGutendexLicenseCheck } from './gutendex-books-license-check';
export interface GutendexBaweiVerdict { source: 'gutendex-books'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GutendexBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGutendexBawei(card: GutendexCatalogCard, readback: unknown, license: unknown): GutendexBaweiVerdict {
  const initial = judgeGutendexBaweiInitial(card);
  const rb = validateGutendexTrueReadback(card, readback);
  const lic = validateGutendexLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official books refetch sha equal totalResults=${rb.refetchTotalResults} ids checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: PG text not restricted by U.S. copyright, trademark/license not public domain, redistribution subject to trademark license especially commercial, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`gutendex-books bawei fail: ${failedDims.join(',')}`);
  return { source: 'gutendex-books', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

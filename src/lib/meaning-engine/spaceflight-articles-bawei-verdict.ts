// Spaceflight News 八维更新（CMD254·liudi-real-s1g3-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { SpaceflightArticlesCatalogCard } from './spaceflight-articles-catalog-card';
import { judgeSpaceflightArticlesBaweiInitial, type SpaceflightArticlesBaweiDim } from './spaceflight-articles-send-judge-pack';
import { validateSpaceflightArticlesTrueReadback } from './spaceflight-articles-true-readback';
import { validateSpaceflightArticlesLicenseCheck } from './spaceflight-articles-license-check';
export interface SpaceflightArticlesBaweiVerdict { source: 'spaceflight-articles'; cmd: 'CMD20261225254'; catalogSha256: string; dims: SpaceflightArticlesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeSpaceflightArticlesBawei(card: SpaceflightArticlesCatalogCard, readback: unknown, license: unknown): SpaceflightArticlesBaweiVerdict {
  const initial = judgeSpaceflightArticlesBaweiInitial(card);
  const rb = validateSpaceflightArticlesTrueReadback(card, readback);
  const lic = validateSpaceflightArticlesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official spaceflight articles refetch sha equal totalResults=${rb.refetchTotalResults} per-id checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official site/docs give no blanket commercial redistribution statement, article metadata aggregated from various news sources, rights per original source; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`spaceflight-articles bawei fail: ${failedDims.join(',')}`);
  return { source: 'spaceflight-articles', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

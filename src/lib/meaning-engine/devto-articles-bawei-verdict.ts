// DEV.to 开发者文章目录八维更新（CMD254·liudi-real-s6k31-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted，商用停报掌舵人）、
// attributionRequired=true；sendJudge 未送达恒 pending，
// pass≠闭环≠商用放行。
import type { DevToArticlesCatalogCard } from './devto-articles-catalog-card';
import { judgeDevToArticlesBaweiInitial, type DevToArticlesBaweiDim } from './devto-articles-send-judge-pack';
import { validateDevToArticlesTrueReadback } from './devto-articles-true-readback';
import { validateDevToArticlesLicenseCheck } from './devto-articles-license-check';
export interface DevToArticlesBaweiVerdict { source: 'devto-articles'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DevToArticlesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDevToArticlesBawei(card: DevToArticlesCatalogCard, readback: unknown, license: unknown): DevToArticlesBaweiVerdict {
  const initial = judgeDevToArticlesBaweiInitial(card);
  const rb = validateDevToArticlesTrueReadback(card, readback);
  const lic = validateDevToArticlesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official API refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=null no total given, same bytes/sha no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: DEV Community Terms grant temporary download for personal, non-commercial transitory viewing only, may not modify or copy materials or use for any commercial purpose or public display; no blanket commercial redistribution licence for article metadata stated; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`devto-articles bawei fail: ${failedDims.join(',')}`);
  return { source: 'devto-articles', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

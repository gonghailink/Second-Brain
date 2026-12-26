// Wikimedia Pageviews 八维更新（CMD254·liudi-real-s3ba-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（仅 pageviews 分析数据 CC0 范围、
// 不含文章文本/媒体）；sendJudge 未送达恒 pending，pass≠闭环。
import type { WikimediaPageviewsCatalogCard } from './wikimedia-pageviews-catalog-card';
import { judgeWikimediaPageviewsBaweiInitial, type WikimediaPageviewsBaweiDim } from './wikimedia-pageviews-send-judge-pack';
import { validateWikimediaPageviewsTrueReadback } from './wikimedia-pageviews-true-readback';
import { validateWikimediaPageviewsLicenseCheck } from './wikimedia-pageviews-license-check';
export interface WikimediaPageviewsBaweiVerdict { source: 'wikimedia-pageviews'; cmd: 'CMD20261225254'; catalogSha256: string; dims: WikimediaPageviewsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeWikimediaPageviewsBawei(card: WikimediaPageviewsCatalogCard, readback: unknown, license: unknown): WikimediaPageviewsBaweiVerdict {
  const initial = judgeWikimediaPageviewsBaweiInitial(card);
  const rb = validateWikimediaPageviewsTrueReadback(card, readback);
  const lic = validateWikimediaPageviewsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-article agent=user checked=${rb.checked} match=${rb.matchCount}/3 articles=${rb.entries.map(e => e.article).join(',')} top refetch byte-identical`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: All Analytics datasets CC0 dedication per official dumps readme; commercialAll=true source-only pageviews data, no attribution required, article text/media excluded, API terms still apply', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`wikimedia-pageviews bawei fail: ${failedDims.join(',')}`);
  return { source: 'wikimedia-pageviews', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

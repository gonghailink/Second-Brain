// DOAJ 八维更新（CMD254·liudi-real-s2bk-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列仅文章级元数据 CC0 范围；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { DoajArticlesCatalogCard } from './doaj-articles-catalog-card';
import { judgeDoajBaweiInitial, type DoajBaweiDim } from './doaj-articles-send-judge-pack';
import { validateDoajTrueReadback } from './doaj-articles-true-readback';
import { validateDoajLicenseCheck } from './doaj-articles-license-check';
export interface DoajBaweiVerdict { source: 'doaj-articles'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DoajBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDoajBawei(card: DoajArticlesCatalogCard, readback: unknown, license: unknown): DoajBaweiVerdict {
  const initial = judgeDoajBaweiInitial(card);
  const rb = validateDoajTrueReadback(card, readback);
  const lic = validateDoajLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-id official api/articles refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: DOAJ Terms article-level metadata under CC0 waiver (CC0 1.0 Universal); commercialAll=true article-level metadata scope only, site content CC BY-SA 4.0 and article full text excluded', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`doaj bawei fail: ${failedDims.join(',')}`);
  return { source: 'doaj-articles', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

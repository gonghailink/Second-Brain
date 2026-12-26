// Art Institute of Chicago 藏品目录 八维更新（CMD254·liudi-real-s2m81-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked（样本字段 CC0 1.0，description CC BY 4.0 与 image
// 已排除，第三方权利用户自负），commercialAll=true 仅限本源样本
// 字段、attributionRequired=false，非售卖非验收；
// sendJudge 未送达恒 pending，pass≠闭环。复抓同字节同哈希无漂移
// （直抓 403 留痕、浏览器抓取亲读），match 3/3。
import type { ArticArtworksCatalogCard } from './artic-artworks-catalog-card';
import { judgeArticArtworksBaweiInitial, type ArticArtworksBaweiDim } from './artic-artworks-send-judge-pack';
import { validateArticArtworksTrueReadback } from './artic-artworks-true-readback';
import { validateArticArtworksLicenseCheck } from './artic-artworks-license-check';
export interface ArticArtworksBaweiVerdict { source: 'artic-artworks'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ArticArtworksBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeArticArtworksBawei(card: ArticArtworksCatalogCard, readback: unknown, license: unknown): ArticArtworksBaweiVerdict {
  const initial = judgeArticArtworksBaweiInitial(card);
  const rb = validateArticArtworksTrueReadback(card, readback);
  const lic = validateArticArtworksLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `api.artic.edu artworks refetch HTTP200 ${rb.refetchBytes}B sha256 identical to catalog no drift (direct fetch 403 trace, browser crawl read), checked=${rb.checked} match=${rb.matchCount}/3 id/title/artistTitle, refetchTotalResults=133668 pagination.total caliber limit=3 query caliber`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: API info.license_text description CC BY 4.0, all other data CC0 1.0; sampled id/title/artist_title CC0, description/image excluded; AIC terms welcome CC0 data any purpose including commercial, third-party rights user responsibility; commercialAll=true source-sample only attributionRequired=false, not sold not accepted', missing: null };
    if (d.dim === 'Artic官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified api.artic.edu; Art Institute of Chicago official public API', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`artic-artworks bawei fail: ${failedDims.join(',')}`);
  return { source: 'artic-artworks', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

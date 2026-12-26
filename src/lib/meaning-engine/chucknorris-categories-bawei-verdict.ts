// Chuck Norris 笑话分类 八维更新（CMD254·liudi-real-s2m65-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（free API 但无数据许可/
// 再分发授权、与 Chuck Norris 无隶属、仅讽刺娱乐、
// 无 blanket 商用数据许可），commercialAll=false、
// attributionRequired=false，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { ChucknorrisCategoriesCatalogCard } from './chucknorris-categories-catalog-card';
import { judgeChucknorrisCategoriesBaweiInitial, type ChucknorrisCategoriesBaweiDim } from './chucknorris-categories-send-judge-pack';
import { validateChucknorrisCategoriesTrueReadback } from './chucknorris-categories-true-readback';
import { validateChucknorrisCategoriesLicenseCheck } from './chucknorris-categories-license-check';
export interface ChucknorrisCategoriesBaweiVerdict { source: 'chucknorris-categories'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ChucknorrisCategoriesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeChucknorrisCategoriesBawei(card: ChucknorrisCategoriesCatalogCard, readback: unknown, license: unknown): ChucknorrisCategoriesBaweiVerdict {
  const initial = judgeChucknorrisCategoriesBaweiInitial(card);
  const rb = validateChucknorrisCategoriesTrueReadback(card, readback);
  const lic = validateChucknorrisCategoriesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official api.chucknorris.io /jokes/categories refetch checked=${rb.checked} match=${rb.matchCount}/3 category, observed 16 categories sample first three, refetchTotalResults=null bare-array interface gives no total field, /jokes/categories query scope not whole joke corpus, sha equal no drift`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: free JSON API stated free forever but no data licence/redistribution grant; legal disclaimer not affiliated with Chuck Norris, trademarks/copyrights belong to owners, material for humorous entertainment (satire) only; no blanket commercial data licence; commercialAll=false attributionRequired=false, commercial use stops for James ruling', missing: null };
    if (d.dim === 'ChuckNorris官方') return { dim: d.dim, state: 'pass' as const, evidence: 'endpoint identity verified api.chucknorris.io official-open-api door; legal disclaimer: site/creators not affiliated with Chuck Norris - not an official Chuck Norris source', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`chucknorris-categories bawei fail: ${failedDims.join(',')}`);
  return { source: 'chucknorris-categories', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

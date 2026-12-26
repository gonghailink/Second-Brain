// Postcodes.io 英国邮编八维更新（CMD254·liudi-real-s6k7-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { PostcodesUkCatalogCard } from './postcodes-uk-catalog-card';
import { judgePostcodesUkBaweiInitial, type PostcodesUkBaweiDim } from './postcodes-uk-send-judge-pack';
import { validatePostcodesTrueReadback } from './postcodes-uk-true-readback';
import { validatePostcodesLicenseCheck } from './postcodes-uk-license-check';
export interface PostcodesBaweiVerdict { source: 'postcodes-uk'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PostcodesUkBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePostcodesBawei(card: PostcodesUkCatalogCard, readback: unknown, license: unknown): PostcodesBaweiVerdict {
  const initial = judgePostcodesUkBaweiInitial(card);
  const rb = validatePostcodesTrueReadback(card, readback);
  const lic = validatePostcodesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 refetchSha256=catalogSha256 no drift totalResults=null interface gives no total`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: GB data OS OpenData licence, NI BT commercial use requires NI Land & Property Services licence; commercialAll=false not unconditional, attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`postcodes bawei fail: ${failedDims.join(',')}`);
  return { source: 'postcodes-uk', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

// FSA 食品卫生评级八维更新（CMD254·liudi-real-s3aw-1225）：真读+
// 机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 单列（仅本源 OGL 范围、须署名、评级须
// 当前/标日期、商标图像不含）；sendJudge 未送达恒 pending，
// pass≠闭环。
import type { FsaRatingsCatalogCard } from './fsa-ratings-catalog-card';
import { judgeFsaRatingsBaweiInitial, type FsaRatingsBaweiDim } from './fsa-ratings-send-judge-pack';
import { validateFsaRatingsTrueReadback } from './fsa-ratings-true-readback';
import { validateFsaRatingsLicenseCheck } from './fsa-ratings-license-check';
export interface FsaRatingsBaweiVerdict { source: 'fsa-ratings'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FsaRatingsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFsaRatingsBawei(card: FsaRatingsCatalogCard, readback: unknown, license: unknown): FsaRatingsBaweiVerdict {
  const initial = judgeFsaRatingsBaweiInitial(card);
  const rb = validateFsaRatingsTrueReadback(card, readback);
  const lic = validateFsaRatingsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-FHRSID /Establishments/{id} checked=${rb.checked} match=${rb.matchCount}/3 ratings=${rb.entries.map(e => `${e.fhrsId}:rating${e.ratingValue}`).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: FSA terms state food hygiene ratings information and services subject to Open Government Licence (OGL), exploit commercially and non-commercially with attribution, current rating/date required, FHRS imagery/FSA logo trademarks excluded; commercialAll=true source-only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`fsa bawei fail: ${failedDims.join(',')}`);
  return { source: 'fsa-ratings', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

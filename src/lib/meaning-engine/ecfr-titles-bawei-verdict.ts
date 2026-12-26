// eCFR 八维更新（CMD254·liudi-real-s2bw-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { EcfrTitlesCatalogCard } from './ecfr-titles-catalog-card';
import { judgeEcfrTitlesBaweiInitial, type EcfrTitlesBaweiDim } from './ecfr-titles-send-judge-pack';
import { validateEcfrTitlesTrueReadback } from './ecfr-titles-true-readback';
import { validateEcfrTitlesLicenseCheck } from './ecfr-titles-license-check';
export interface EcfrTitlesBaweiVerdict { source: 'ecfr-titles'; cmd: 'CMD20261225254'; catalogSha256: string; dims: EcfrTitlesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeEcfrTitlesBawei(card: EcfrTitlesCatalogCard, readback: unknown, license: unknown): EcfrTitlesBaweiVerdict {
  const initial = judgeEcfrTitlesBaweiInitial(card);
  const rb = validateEcfrTitlesTrueReadback(card, readback);
  const lic = validateEcfrTitlesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official titles refetch sha equal + per-title versions refetch checked=${rb.checked} match=${rb.matchCount}/3 totalResults=${rb.refetchTotalResults} numbers=${rb.entries.map(e => e.number).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: official eCFR/OFR pages carry no public-domain or blanket commercial redistribution statement, commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`ecfr-titles bawei fail: ${failedDims.join(',')}`);
  return { source: 'ecfr-titles', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

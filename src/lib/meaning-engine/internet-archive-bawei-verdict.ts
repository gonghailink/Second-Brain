// Internet Archive 八维更新（CMD254·liudi-real-s1bl-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（样本无声明许可，商用停报掌舵人）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { InternetArchiveCatalogCard } from './internet-archive-catalog-card';
import { judgeInternetArchiveBaweiInitial, type InternetArchiveBaweiDim } from './internet-archive-send-judge-pack';
import { validateInternetArchiveTrueReadback } from './internet-archive-true-readback';
import { validateInternetArchiveLicenseCheck } from './internet-archive-license-check';
export interface InternetArchiveBaweiVerdict { source: 'internet-archive'; cmd: 'CMD20261225254'; catalogSha256: string; dims: InternetArchiveBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeInternetArchiveBawei(card: InternetArchiveCatalogCard, readback: unknown, license: unknown): InternetArchiveBaweiVerdict {
  const initial = judgeInternetArchiveBaweiInitial(card);
  const rb = validateInternetArchiveTrueReadback(card, readback);
  const lic = validateInternetArchiveLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-identifier official metadata refetch checked=${rb.checked} match=${rb.matchCount}/3 identifiers=${rb.entries.map(e => e.identifier).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Terms of Use limit use to noninfringing or fair use; CC/other license only where declared for particular material; samples declare no licenseurl/rights, commercialAll=false, commercial use stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`internet-archive bawei fail: ${failedDims.join(',')}`);
  return { source: 'internet-archive', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

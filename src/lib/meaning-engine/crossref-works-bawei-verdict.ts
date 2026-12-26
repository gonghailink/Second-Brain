// Crossref 第一百三十八门八维更新（CMD254·liudi-real-s1k5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=true 仅书目元数据口径（abstracts 例外样本未收）、
// attributionRequired=false；sendJudge 未送达恒 pending，
// pass≠闭环；totalResults 接口给数明标口径不垫数。
import type { CrossrefWorksCatalogCard } from './crossref-works-catalog-card';
import { judgeCrossrefWorksBaweiInitial, type CrossrefWorksBaweiDim } from './crossref-works-send-judge-pack';
import { validateCrossrefWorksTrueReadback } from './crossref-works-true-readback';
import { validateCrossrefWorksLicenseCheck } from './crossref-works-license-check';
export interface CrossrefWorksBaweiVerdict { source: 'crossref-works'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CrossrefWorksBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCrossrefWorksBawei(card: CrossrefWorksCatalogCard, readback: unknown, license: unknown): CrossrefWorksBaweiVerdict {
  const initial = judgeCrossrefWorksBaweiInitial(card);
  const rb = validateCrossrefWorksTrueReadback(card, readback);
  const lic = validateCrossrefWorksLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch HTTP200 bytes=${rb.refetchBytes} sha identical to catalog no drift, checked=${rb.checked} match=${rb.matchCount}/3, totalResults=${rb.refetchTotalResults} interface-given message.total-results scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-open: Crossref bibliographic metadata reusable without restriction, facts public domain CC0; abstracts exception publisher/author copyright, sample excludes abstracts; commercialAll=true metadata scope only attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`crossref-works bawei fail: ${failedDims.join(',')}`);
  return { source: 'crossref-works', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

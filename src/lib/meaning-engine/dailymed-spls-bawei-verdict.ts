// DailyMed 八维更新（CMD254·liudi-real-s3bq-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（公司提交标签版权不保证）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { DailyMedSplsCatalogCard } from './dailymed-spls-catalog-card';
import { judgeDailyMedBaweiInitial, type DailyMedBaweiDim } from './dailymed-spls-send-judge-pack';
import { validateDailyMedTrueReadback } from './dailymed-spls-true-readback';
import { validateDailyMedLicenseCheck } from './dailymed-spls-license-check';
export interface DailyMedBaweiVerdict { source: 'dailymed-spls'; cmd: 'CMD20261225254'; catalogSha256: string; dims: DailyMedBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeDailyMedBawei(card: DailyMedSplsCatalogCard, readback: unknown, license: unknown): DailyMedBaweiVerdict {
  const initial = judgeDailyMedBaweiInitial(card);
  const rb = validateDailyMedTrueReadback(card, readback);
  const lic = validateDailyMedLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official per-setid refetch checked=${rb.checked} match=${rb.matchCount}/3 list refetch sha equal totalResults=${rb.refetchTotalResults} setids=${rb.entries.map(e => e.setid).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: NLM policy US gov works free with acknowledgement, company-submitted labeling copyright not guaranteed; commercialAll=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`dailymed bawei fail: ${failedDims.join(',')}`);
  return { source: 'dailymed-spls', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

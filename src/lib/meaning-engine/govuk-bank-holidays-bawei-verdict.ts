// GOV.UK 银行假日八维更新（CMD254·liudi-real-s6ar-1225）：真读+机构+许可
// 补维齐，8pass/0pending verdict pass。commercialAll=true 仅本源
// OGL v3.0 许可须署名；sendJudge 未送达恒 pending，pass≠闭环。
import type { GovukBankHolidaysCatalogCard } from './govuk-bank-holidays-catalog-card';
import { judgeGovukBankHolidaysBaweiInitial, type GovukBankHolidaysBaweiDim } from './govuk-bank-holidays-send-judge-pack';
import { validateGovukBankHolidaysTrueReadback } from './govuk-bank-holidays-true-readback';
import { validateGovukBankHolidaysLicenseCheck } from './govuk-bank-holidays-license-check';
export interface GovukBankHolidaysBaweiVerdict { source: 'govuk-bank-holidays'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GovukBankHolidaysBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: true; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGovukBankHolidaysBawei(card: GovukBankHolidaysCatalogCard, readback: unknown, license: unknown): GovukBankHolidaysBaweiVerdict {
  const initial = judgeGovukBankHolidaysBaweiInitial(card);
  const rb = validateGovukBankHolidaysTrueReadback(card, readback);
  const lic = validateGovukBankHolidaysLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `same-endpoint refetch byte-identical sha=${rb.refetchSha256} checked=${rb.checked} match=${rb.matchCount}/3 holidays=${rb.entries.map(e => `${e.date}:${e.title}`).join(' | ')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: Open Government Licence v3.0, commercial and non-commercial exploit allowed with attribution; commercialAll=true source-only', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`govuk-bank-holidays bawei fail: ${failedDims.join(',')}`);
  return { source: 'govuk-bank-holidays', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: true, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

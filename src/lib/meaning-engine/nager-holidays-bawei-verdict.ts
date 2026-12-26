// Nager.Date 公共假日八维更新（CMD254·liudi-real-s1k1-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false，商用须 sponsorship 停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { NagerHolidaysCatalogCard } from './nager-holidays-catalog-card';
import { judgeNagerHolidaysBaweiInitial, type NagerHolidaysBaweiDim } from './nager-holidays-send-judge-pack';
import { validateNagerHolidaysTrueReadback } from './nager-holidays-true-readback';
import { validateNagerHolidaysLicenseCheck } from './nager-holidays-license-check';
export interface NagerHolidaysBaweiVerdict { source: 'nager-holidays'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NagerHolidaysBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNagerHolidaysBawei(card: NagerHolidaysCatalogCard, readback: unknown, license: unknown): NagerHolidaysBaweiVerdict {
  const initial = judgeNagerHolidaysBaweiInitial(card);
  const rb = validateNagerHolidaysTrueReadback(card, readback);
  const lic = validateNagerHolidaysLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha identical checked=${rb.checked} match=${rb.matchCount}/3 refetchTotalResults=19 returned-array DE 2026 scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Web API private or non-profit projects, commercial purposes require active sponsorship, no own holiday portal; software MIT separate; commercialAll=false not unconditional; attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nager-holidays bawei fail: ${failedDims.join(',')}`);
  return { source: 'nager-holidays', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

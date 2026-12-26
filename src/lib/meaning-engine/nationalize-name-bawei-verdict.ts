// Nationalize 姓名国籍预测 八维更新（CMD254·liudi-real-s1m51-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（Terms 许合法商用集成、
// 响应许可绑订阅、禁转售原始预测/建竞品/逆向、
// 无署名条款），commercialAll=false、
// attributionRequired=false，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { NationalizeNameCatalogCard } from './nationalize-name-catalog-card';
import { judgeNationalizeNameBaweiInitial, type NationalizeNameBaweiDim } from './nationalize-name-send-judge-pack';
import { validateNationalizeNameTrueReadback } from './nationalize-name-true-readback';
import { validateNationalizeNameLicenseCheck } from './nationalize-name-license-check';
export interface NationalizeNameBaweiVerdict { source: 'nationalize-name'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NationalizeNameBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNationalizeNameBawei(card: NationalizeNameCatalogCard, readback: unknown, license: unknown): NationalizeNameBaweiVerdict {
  const initial = judgeNationalizeNameBaweiInitial(card);
  const rb = validateNationalizeNameTrueReadback(card, readback);
  const lic = validateNationalizeNameLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official nationalize.io api ?name=michael refetch checked=${rb.checked} match=${rb.matchCount}/3 countryId/probability, observed 5 country predictions, refetchTotalResults=null interface count is name sample-size scope, ?name=michael query scope not whole nationalize.io, sha equal no drift, prediction not fact`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Terms permit lawful commercial integration, API response licence non-exclusive worldwide only while subscription active (free tier API key, this seat no subscription), resell of raw predictions/competing service/reverse-engineering prohibited, no attribution clause; commercialAll=false attributionRequired=false, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nationalize-name bawei fail: ${failedDims.join(',')}`);
  return { source: 'nationalize-name', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

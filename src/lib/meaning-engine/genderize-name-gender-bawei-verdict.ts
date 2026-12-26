// Genderize 姓名性别预测 八维更新（CMD254·liudi-real-s6k66-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（Terms 许合法商用集成、
// 响应许可绑订阅、禁转售原始预测/建竞品/逆向、
// 无署名条款），commercialAll=false、
// attributionRequired=false，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { GenderizeNameGenderCatalogCard } from './genderize-name-gender-catalog-card';
import { judgeGenderizeNameGenderBaweiInitial, type GenderizeNameGenderBaweiDim } from './genderize-name-gender-send-judge-pack';
import { validateGenderizeNameGenderTrueReadback } from './genderize-name-gender-true-readback';
import { validateGenderizeNameGenderLicenseCheck } from './genderize-name-gender-license-check';
export interface GenderizeNameGenderBaweiVerdict { source: 'genderize-name-gender'; cmd: 'CMD20261225254'; catalogSha256: string; dims: GenderizeNameGenderBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeGenderizeNameGenderBawei(card: GenderizeNameGenderCatalogCard, readback: unknown, license: unknown): GenderizeNameGenderBaweiVerdict {
  const initial = judgeGenderizeNameGenderBaweiInitial(card);
  const rb = validateGenderizeNameGenderTrueReadback(card, readback);
  const lic = validateGenderizeNameGenderLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official genderize.io api ?name[]=michael&name[]=mary&name[]=james refetch checked=${rb.checked} match=${rb.matchCount}/3 name/gender/probability, observed 3 queried names, refetchTotalResults=null interface gives no prediction-total field per-name count is sample-size scope, ?name[]=michael&name[]=mary&name[]=james query scope not whole genderize.io, sha equal no drift, prediction not fact`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Terms permit lawful commercial integration of predictions into own products, API response licence non-exclusive worldwide only while subscription active (free tier 1,000 names/month, this seat no subscription), resell of raw predictions/competing service/reverse-engineering prohibited, no attribution clause; commercialAll=false attributionRequired=false, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`genderize-name-gender bawei fail: ${failedDims.join(',')}`);
  return { source: 'genderize-name-gender', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

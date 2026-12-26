// PaleobiologyDB 八维更新（CMD254·liudi-real-s6bt-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false 单列（CC BY-NC-ND 3.0，商用停报掌舵人）；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { PaleobiodbOccurrencesCatalogCard } from './paleobiodb-occurrences-catalog-card';
import { judgePaleobiodbBaweiInitial, type PaleobiodbBaweiDim } from './paleobiodb-occurrences-send-judge-pack';
import { validatePaleobiodbTrueReadback } from './paleobiodb-occurrences-true-readback';
import { validatePaleobiodbLicenseCheck } from './paleobiodb-occurrences-license-check';
export interface PaleobiodbBaweiVerdict { source: 'paleobiodb-occurrences'; cmd: 'CMD20261225254'; catalogSha256: string; dims: PaleobiodbBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgePaleobiodbBawei(card: PaleobiodbOccurrencesCatalogCard, readback: unknown, license: unknown): PaleobiodbBaweiVerdict {
  const initial = judgePaleobiodbBaweiInitial(card);
  const rb = validatePaleobiodbTrueReadback(card, readback);
  const lic = validatePaleobiodbLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `per-id official paleobiodb.org/data1.2/occs/single.json refetch checked=${rb.checked} match=${rb.matchCount}/3 ids=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked: official FAQ CC BY-NC-ND 3.0, attribution required, bars unlicensed derivatives/commercial use; commercialAll=false, commercial stops for James; 2013 CC BY 4.0 decision elsewhere conflicts with live FAQ', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`paleobiodb bawei fail: ${failedDims.join(',')}`);
  return { source: 'paleobiodb-occurrences', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

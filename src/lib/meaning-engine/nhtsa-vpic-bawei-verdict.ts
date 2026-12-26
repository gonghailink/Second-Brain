// NHTSA vPIC 八维更新（CMD254·liudi-real-s2ae-1225）：真读+机构
// 补维，许可诚实 pending，7pass/1pending verdict pending。
// commercialAll=false 单列；sendJudge 未送达恒 pending，pass≠闭环。
import type { NhtsaVpicCatalogCard } from './nhtsa-vpic-catalog-card';
import { judgeNhtsaVpicBaweiInitial, type NhtsaVpicBaweiDim } from './nhtsa-vpic-send-judge-pack';
import { validateNhtsaTrueReadback } from './nhtsa-vpic-true-readback';
import { validateNhtsaLicenseCheck } from './nhtsa-vpic-license-check';
export interface NhtsaBaweiVerdict { source: 'nhtsa-vpic'; cmd: 'CMD20261225254'; catalogSha256: string; dims: NhtsaVpicBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeNhtsaBawei(card: NhtsaVpicCatalogCard, readback: unknown, license: unknown): NhtsaBaweiVerdict {
  const initial = judgeNhtsaVpicBaweiInitial(card);
  const rb = validateNhtsaTrueReadback(card, readback);
  const lic = validateNhtsaLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `same-endpoint refetch byte-identical sha=${rb.refetchSha256} checked=${rb.checked} match=${rb.matchCount}/3 makes=${rb.entries.map(e => e.makeId).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution} pages sha=${lic.pages.map(p => p.sha256).join(',')}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pending' as const, evidence: 'checked-pending: official vPIC pages no explicit public-domain/commercial redistribution statement; commercialAll=false', missing: '待补:NHTSA vPIC 明示许可条款(涉商用停报掌舵人)' };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`nhtsa bawei fail: ${failedDims.join(',')}`);
  return { source: 'nhtsa-vpic', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

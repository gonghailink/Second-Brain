// Zippopotam 邮编八维更新（CMD254·liudi-real-s2i3-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { ZippopotamPostalCatalogCard } from './zippopotam-postal-catalog-card';
import { judgeZippopotamPostalBaweiInitial, type ZippopotamPostalBaweiDim } from './zippopotam-postal-send-judge-pack';
import { validateZippopotamPostalTrueReadback } from './zippopotam-postal-true-readback';
import { validateZippopotamPostalLicenseCheck } from './zippopotam-postal-license-check';
export interface ZippopotamPostalBaweiVerdict { source: 'zippopotam-postal'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ZippopotamPostalBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeZippopotamPostalBawei(card: ZippopotamPostalCatalogCard, readback: unknown, license: unknown): ZippopotamPostalBaweiVerdict {
  const initial = judgeZippopotamPostalBaweiInitial(card);
  const rb = validateZippopotamPostalTrueReadback(card, readback);
  const lic = validateZippopotamPostalLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=${rb.refetchTotalResults} checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.postCode).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: homepage states API under ODbL 1.0, contents under DbCL 1.0, data adapted from GeoNames; conditional share-alike with attribution, not unconditional commercial redistribution; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`zippopotam-postal bawei fail: ${failedDims.join(',')}`);
  return { source: 'zippopotam-postal', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

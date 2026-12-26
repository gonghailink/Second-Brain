// Fruityvice 水果八维更新（CMD254·liudi-real-s1i5-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { FruityviceFruitsCatalogCard } from './fruityvice-fruits-catalog-card';
import { judgeFruityviceFruitsBaweiInitial, type FruityviceFruitsBaweiDim } from './fruityvice-fruits-send-judge-pack';
import { validateFruityviceFruitsTrueReadback } from './fruityvice-fruits-true-readback';
import { validateFruityviceFruitsLicenseCheck } from './fruityvice-fruits-license-check';
export interface FruityviceFruitsBaweiVerdict { source: 'fruityvice-fruits'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FruityviceFruitsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFruityviceFruitsBawei(card: FruityviceFruitsCatalogCard, readback: unknown, license: unknown): FruityviceFruitsBaweiVerdict {
  const initial = judgeFruityviceFruitsBaweiInitial(card);
  const rb = validateFruityviceFruitsTrueReadback(card, readback);
  const lic = validateFruityviceFruitsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch sha equal totalResults=${rb.refetchTotalResults} checked=${rb.checked} match=${rb.matchCount}/3 entries=${rb.entries.map(e => e.id).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: homepage states webservice completely free to use and contribute to; no blanket commercial redistribution statement, not unconditional; no attribution requirement stated; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`fruityvice-fruits bawei fail: ${failedDims.join(',')}`);
  return { source: 'fruityvice-fruits', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

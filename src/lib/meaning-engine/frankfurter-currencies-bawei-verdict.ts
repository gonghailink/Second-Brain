// Frankfurter 货币清单八维更新（CMD254·liudi-real-s6f8-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { FrankfurterCurrenciesCatalogCard } from './frankfurter-currencies-catalog-card';
import { judgeFrankfurterCurrenciesBaweiInitial, type FrankfurterCurrenciesBaweiDim } from './frankfurter-currencies-send-judge-pack';
import { validateFrankfurterCurrenciesTrueReadback } from './frankfurter-currencies-true-readback';
import { validateFrankfurterCurrenciesLicenseCheck } from './frankfurter-currencies-license-check';
export interface FrankfurterCurrenciesBaweiVerdict { source: 'frankfurter-currencies'; cmd: 'CMD20261225254'; catalogSha256: string; dims: FrankfurterCurrenciesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeFrankfurterCurrenciesBawei(card: FrankfurterCurrenciesCatalogCard, readback: unknown, license: unknown): FrankfurterCurrenciesBaweiVerdict {
  const initial = judgeFrankfurterCurrenciesBaweiInitial(card);
  const rb = validateFrankfurterCurrenciesTrueReadback(card, readback);
  const lic = validateFrankfurterCurrenciesLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official currencies refetch sha equal totalResults=${rb.refetchTotalResults} per-code latest checked=${rb.checked} match=${rb.matchCount}/3 codes=${rb.entries.map(e => e.code).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: MIT License software with copyright notice, central-bank sourced rates, no blanket commercial redistribution; commercialAll=false attributionRequired=true', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`frankfurter-currencies bawei fail: ${failedDims.join(',')}`);
  return { source: 'frankfurter-currencies', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

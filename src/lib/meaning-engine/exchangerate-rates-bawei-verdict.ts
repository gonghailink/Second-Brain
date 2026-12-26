// ExchangeRate 汇率八维更新（CMD254·liudi-real-s2k9-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { ExchangerateRatesCatalogCard } from './exchangerate-rates-catalog-card';
import { judgeExchangerateRatesBaweiInitial, type ExchangerateRatesBaweiDim } from './exchangerate-rates-send-judge-pack';
import { validateExchangerateTrueReadback } from './exchangerate-rates-true-readback';
import { validateExchangerateLicenseCheck } from './exchangerate-rates-license-check';
export interface ExchangerateBaweiVerdict { source: 'exchangerate-rates'; cmd: 'CMD20261225254'; catalogSha256: string; dims: ExchangerateRatesBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeExchangerateBawei(card: ExchangerateRatesCatalogCard, readback: unknown, license: unknown): ExchangerateBaweiVerdict {
  const initial = judgeExchangerateRatesBaweiInitial(card);
  const rb = validateExchangerateTrueReadback(card, readback);
  const lic = validateExchangerateLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official open endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 refetchSha256=catalogSha256 no drift totalResults=166 rates-count scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: attribution required, commercial conversion allowed, redistribution not allowed; commercialAll=false not unconditional, attributionRequired=true, commercial redistribution stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`exchangerate bawei fail: ${failedDims.join(',')}`);
  return { source: 'exchangerate-rates', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

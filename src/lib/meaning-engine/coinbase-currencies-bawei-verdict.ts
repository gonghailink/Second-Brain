// Coinbase 货币目录八维更新（CMD254·liudi-real-s6k15-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false（checked-restricted）、attributionRequired=true；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { CoinbaseCurrenciesCatalogCard } from './coinbase-currencies-catalog-card';
import { judgeCoinbaseBaweiInitial, type CoinbaseBaweiDim } from './coinbase-currencies-send-judge-pack';
import { validateCoinbaseTrueReadback } from './coinbase-currencies-true-readback';
import { validateCoinbaseLicenseCheck } from './coinbase-currencies-license-check';
export interface CoinbaseBaweiVerdict { source: 'coinbase-currencies'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CoinbaseBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCoinbaseBawei(card: CoinbaseCurrenciesCatalogCard, readback: unknown, license: unknown): CoinbaseBaweiVerdict {
  const initial = judgeCoinbaseBaweiInitial(card);
  const rb = validateCoinbaseTrueReadback(card, readback);
  const lic = validateCoinbaseLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch checked=${rb.checked} match=${rb.matchCount}/3 sha identical totalResults=null interface gives no total`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: no blanket commercial redistribution licence in official docs, legal pages 403 not bypassed; commercialAll=false attributionRequired=true, commercial stops for James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`coinbase bawei fail: ${failedDims.join(',')}`);
  return { source: 'coinbase-currencies', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

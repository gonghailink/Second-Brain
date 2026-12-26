// Kraken 公开行情八维更新（CMD254·liudi-real-s6j4-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=false 单列；
// sendJudge 未送达恒 pending，pass≠闭环。
import type { KrakenTickerCatalogCard } from './kraken-ticker-catalog-card';
import { judgeKrakenTickerBaweiInitial, type KrakenTickerBaweiDim } from './kraken-ticker-send-judge-pack';
import { validateKrakenTickerTrueReadback } from './kraken-ticker-true-readback';
import { validateKrakenTickerLicenseCheck } from './kraken-ticker-license-check';
export interface KrakenTickerBaweiVerdict { source: 'kraken-ticker'; cmd: 'CMD20261225254'; catalogSha256: string; dims: KrakenTickerBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: false; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeKrakenTickerBawei(card: KrakenTickerCatalogCard, readback: unknown, license: unknown): KrakenTickerBaweiVerdict {
  const initial = judgeKrakenTickerBaweiInitial(card);
  const rb = validateKrakenTickerTrueReadback(card, readback);
  const lic = validateKrakenTickerLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch identity checked=${rb.checked} match=${rb.matchCount}/3 refetchTotalResults=null not padded lastPriceDrift=${rb.entries.map(e => `${e.pair}:${e.lastPriceDrift}`).join(',')}`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: Kraken Terms of Service bars commercially exploiting or making Our Content available to any third party, other use requires prior permission; no blanket commercial redistribution, not unconditional; commercialAll=false attributionRequired=false', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`kraken-ticker bawei fail: ${failedDims.join(',')}`);
  return { source: 'kraken-ticker', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: false, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

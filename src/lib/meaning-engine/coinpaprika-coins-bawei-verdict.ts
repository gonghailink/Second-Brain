// Coinpaprika 币目录 八维更新（CMD254·liudi-real-s6k74-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// 许可 checked-restricted（Free 档免版税有限许可、
// 商用仅非 Free 付费档、禁超目的再分发、须署名
// Powered by Coinparika[sic]、无 blanket 商用数据
// 许可），commercialAll=false、
// attributionRequired=true，商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环≠商用放行。
import type { CoinpaprikaCoinsCatalogCard } from './coinpaprika-coins-catalog-card';
import { judgeCoinpaprikaCoinsBaweiInitial, type CoinpaprikaCoinsBaweiDim } from './coinpaprika-coins-send-judge-pack';
import { validateCoinpaprikaCoinsTrueReadback } from './coinpaprika-coins-true-readback';
import { validateCoinpaprikaCoinsLicenseCheck } from './coinpaprika-coins-license-check';
export interface CoinpaprikaCoinsBaweiVerdict { source: 'coinpaprika-coins'; cmd: 'CMD20261225254'; catalogSha256: string; dims: CoinpaprikaCoinsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeCoinpaprikaCoinsBawei(card: CoinpaprikaCoinsCatalogCard, readback: unknown, license: unknown): CoinpaprikaCoinsBaweiVerdict {
  const initial = judgeCoinpaprikaCoinsBaweiInitial(card);
  const rb = validateCoinpaprikaCoinsTrueReadback(card, readback);
  const lic = validateCoinpaprikaCoinsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official api.coinpaprika.com /v1/coins refetch checked=${rb.checked} match=${rb.matchCount}/3 id/name/symbol, array length 63151 both fetches sample first three, refetch 7659915B vs catalog 7659879B live drift tail, refetchTotalResults=null bare-array interface gives no total field, /v1/coins query scope not whole Coinpaprika corpus`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted: API Terms limited revocable licence royalty-free in Plan Free, commercial use eligible only in Plans other than Free (paid, this seat no plan/key), no further distribution beyond licence purpose, attribution Powered by Coinparika [sic] required; no blanket commercial data licence; commercialAll=false attributionRequired=true, commercial use stops for James ruling', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`coinpaprika-coins bawei fail: ${failedDims.join(',')}`);
  return { source: 'coinpaprika-coins', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}

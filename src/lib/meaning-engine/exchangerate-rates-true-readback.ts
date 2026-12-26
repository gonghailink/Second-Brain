// ExchangeRate 汇率真读回读校验（CMD254·liudi-real-s2k9-1225）
// 复抓官方 open 端点 latest/USD HTTP200 2973B，sha 与目录卡
// 全等无漂移，身份 match 3/3；totalResults=166 为 rates 键数
// 口径；样本只收 code/rate，不收其余币种明细。
import type { ExchangerateRatesCatalogCard } from './exchangerate-rates-catalog-card';
export interface ExchangerateReadbackEntry { code: string; rate: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ExchangerateTrueReadback { source: 'exchangerate-rates'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ExchangerateReadbackEntry[]; accepted: false; price: null; }
export function validateExchangerateTrueReadback(card: ExchangerateRatesCatalogCard, rb: any): ExchangerateTrueReadback {
  if (!rb || rb.source !== 'exchangerate-rates' || rb.trueReadback !== 'done') throw new Error('exchangerate readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('exchangerate readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 166 || rb.refetchBytes !== 2973 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('exchangerate readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.code !== c.code || e.rate !== c.rate || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`exchangerate readback entry mismatch ${e.code}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('exchangerate readback accepted/price');
  return rb as ExchangerateTrueReadback;
}

// Frankfurter 货币清单真读回读校验（CMD254·liudi-real-s6f8-1225）
// 清单复抓 703B sha 与目录卡全等、totalResults=30 未漂移
// （currencies 清单键数、全量返回映射口径，样本清单前三条
// 非全部货币明细/汇率）；逐 code 官方 /v1/latest?base={code}
// &symbols=USD 真抓 3/3 HTTP200，code/name 与目录卡 match
// 3/3（name 由清单复抓映射核，latest 只验 code 有效、汇率值
// 不收）；/v1/currencies/AUD 探针 404 如实登记未绕。
import type { FrankfurterCurrenciesCatalogCard } from './frankfurter-currencies-catalog-card';
export interface FrankfurterCurrenciesReadbackEntry { code: string; name: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface FrankfurterCurrenciesTrueReadback { source: 'frankfurter-currencies'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: FrankfurterCurrenciesReadbackEntry[]; accepted: false; price: null; }
export function validateFrankfurterCurrenciesTrueReadback(card: FrankfurterCurrenciesCatalogCard, rb: any): FrankfurterCurrenciesTrueReadback {
  if (!rb || rb.source !== 'frankfurter-currencies' || rb.trueReadback !== 'done') throw new Error('frankfurter-currencies readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('frankfurter-currencies readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 30 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('frankfurter-currencies readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.code !== c.code || e.name !== c.name || 'rates' in e || 'rate' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`frankfurter-currencies readback entry mismatch ${e.code}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('frankfurter-currencies readback accepted/price');
  return rb as FrankfurterCurrenciesTrueReadback;
}

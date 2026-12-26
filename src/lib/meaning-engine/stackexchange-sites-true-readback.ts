// Stack Exchange 站点目录 真读回读校验（CMD254·liudi-real-s2m54-1225）
// 复抓官方 api.stackexchange.com /2.3/sites?pagesize=3，
// HTTP400 throttle_violation（error_id 502，IP 限流
// 27472 秒），未绕行；无 items 返回，name/
// apiSiteParameter/siteType match 0/3，真读恒
// pending-throttled 不冒充 done。接口未给站点总数
// 字段 has_more=true，refetchTotalResults=null 不垫数。
import type { StackExchangeSitesCatalogCard } from './stackexchange-sites-catalog-card';
export interface StackExchangeSitesReadbackEntry { name: string; apiSiteParameter: string; siteType: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface StackExchangeSitesTrueReadback { source: 'stackexchange-sites'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'pending-throttled'; entries: StackExchangeSitesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateStackExchangeSitesTrueReadback(card: StackExchangeSitesCatalogCard, rb: any): StackExchangeSitesTrueReadback {
  if (!rb || rb.source !== 'stackexchange-sites' || rb.trueReadback !== 'pending-throttled') throw new Error('stackexchange-sites readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('stackexchange-sites readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 0 || rb.refetchTotalResults !== null || rb.refetchBytes !== 141 || rb.refetchSha256 !== '09da1a72472f33d78b7dfb0e93c94daab5e31baccfa7f6195e0b32a8cf8f3a7b' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('stackexchange-sites readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.apiSiteParameter !== c.apiSiteParameter || e.siteType !== c.siteType || Object.keys(e).length !== 7 || e.match !== false || e.httpStatus !== 400 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`stackexchange-sites readback entry mismatch ${e.apiSiteParameter}`);
  });
  if (!String(rb.note).includes('throttle_violation') || !String(rb.note).includes('not bypassed') || !String(rb.note).includes('pending-throttled')) throw new Error('stackexchange-sites readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('stackexchange-sites readback accepted/price');
  return rb as StackExchangeSitesTrueReadback;
}

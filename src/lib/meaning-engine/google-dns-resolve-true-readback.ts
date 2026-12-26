// Google DNS 解析真读回读校验（CMD254·liudi-real-s6k58-1225）
// 复抓官方 dns.google resolve?name=google.com&type=A，
// HTTP200 552B，Answer 再实查 6 条，name/type/TTL
// match 3/3、地址后缀 .102/.139/.113 match 3/3；
// anycast 前缀 live drift（目录 142.251.116.x →
// 复抓 142.250.9.x）如实登记不藏，sha 不同属实时
// 漂移非结构漂移。接口未给总数字段
// refetchTotalResults=null 不垫数，name=google.com
// &type=A 口径、非 Google Public DNS 全集，
// 不收 Comment/Question 明细。
import type { GoogleDnsResolveCatalogCard } from './google-dns-resolve-catalog-card';
export interface GoogleDnsResolveReadbackEntry { name: string; type: number; TTL: number; catalogData: string; refetchData: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface GoogleDnsResolveTrueReadback { source: 'google-dns-resolve'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: GoogleDnsResolveReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateGoogleDnsResolveTrueReadback(card: GoogleDnsResolveCatalogCard, rb: any): GoogleDnsResolveTrueReadback {
  if (!rb || rb.source !== 'google-dns-resolve' || rb.trueReadback !== 'done') throw new Error('google-dns-resolve readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('google-dns-resolve readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 552 || rb.refetchSha256 !== '74814211ef2e174c6341748db2ac2536aa513ee84310de33e15553270c296ada' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('google-dns-resolve readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    const suffix = (s: string) => s.split('.').pop();
    if (e.name !== c.name || e.type !== c.type || e.TTL !== c.TTL || e.catalogData !== c.data || suffix(e.refetchData) !== suffix(c.data) || e.refetchData === c.data || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`google-dns-resolve readback entry mismatch ${e.catalogData}`);
  });
  if (!String(rb.note).includes('anycast prefix live drift') || !String(rb.note).includes('refetchTotalResults=null') || !String(rb.note).includes('not whole Google Public DNS')) throw new Error('google-dns-resolve readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('google-dns-resolve readback accepted/price');
  return rb as GoogleDnsResolveTrueReadback;
}

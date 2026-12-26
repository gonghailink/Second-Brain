// Mozilla Add-ons 真读回读校验（CMD254·liudi-real-s1f8-1225）
// 清单复抓 10542B、totalResults=357 未漂移（count
// q=climate&type=extension 查询口径，样本第一页三条非全部
// 扩展明细）；复抓 sha 与目录卡不同（61c91563…accfb vs
// 13b1f1b3…17b5，响应内签名链接轮换，三条身份/总数/字节
// 全等，如实登记不冒充 sha 全等）；逐 slug 官方
// /api/v5/addons/addon/{slug}/ 真抓 3/3 HTTP200，
// id/slug/name/type/averageDailyUsers 与目录卡 match 3/3；
// 样本不收 authors/description/current_version/icons。
import type { MozillaAddonsSearchCatalogCard } from './mozilla-addons-search-catalog-card';
export interface MozillaAddonsSearchReadbackEntry { id: number; slug: string; name: string; type: string; averageDailyUsers: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MozillaAddonsSearchTrueReadback { source: 'mozilla-addons-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: MozillaAddonsSearchReadbackEntry[]; accepted: false; price: null; }
export const MOZILLA_ADDONS_SEARCH_REFETCH_SHA256 = '61c91563582a3ea7ba635b01a5f8f72976cd7bff6d2bca82670bbd75f15accfb';
export function validateMozillaAddonsSearchTrueReadback(card: MozillaAddonsSearchCatalogCard, rb: any): MozillaAddonsSearchTrueReadback {
  if (!rb || rb.source !== 'mozilla-addons-search' || rb.trueReadback !== 'done') throw new Error('mozilla-addons-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== MOZILLA_ADDONS_SEARCH_REFETCH_SHA256) throw new Error('mozilla-addons-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 357 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('mozilla-addons-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.slug !== c.slug || e.name !== c.name || e.type !== c.type || e.averageDailyUsers !== c.averageDailyUsers || 'authors' in e || 'description' in e || 'current_version' in e || 'icons' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`mozilla-addons-search readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('mozilla-addons-search readback accepted/price');
  return rb as MozillaAddonsSearchTrueReadback;
}

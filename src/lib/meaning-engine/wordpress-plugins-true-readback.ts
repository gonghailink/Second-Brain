// WordPress.org 插件目录真读回读校验（CMD254·liudi-real-s3k22-1225）
// 复抓官方端点 query_plugins per_page=3，HTTP200 38360B，
// sha 与目录卡全等无漂移；身份 name/slug/version/rating/
// activeInstalls match 3/3。totalResults=80132 为接口明示
// info.results 插件目录查询口径，样本前三条非全部明细；
// 不收 description/author/download_link/homepage/icons/tags。
import type { WordpressPluginsCatalogCard } from './wordpress-plugins-catalog-card';
export interface WordpressPluginsReadbackEntry { name: string; slug: string; version: string; rating: number; activeInstalls: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface WordpressPluginsTrueReadback { source: 'wordpress-plugins'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: WordpressPluginsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateWordpressPluginsTrueReadback(card: WordpressPluginsCatalogCard, rb: any): WordpressPluginsTrueReadback {
  if (!rb || rb.source !== 'wordpress-plugins' || rb.trueReadback !== 'done') throw new Error('wordpress-plugins readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('wordpress-plugins readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 80132 || rb.refetchBytes !== 38360 || rb.refetchSha256 !== '55e48f5b7d2a09f647071de21cd3bc60275894f3283e203313bb546fa2040bd7' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('wordpress-plugins readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.slug !== c.slug || e.version !== c.version || e.rating !== c.rating || e.activeInstalls !== c.activeInstalls || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`wordpress-plugins readback entry mismatch ${e.slug}`);
  });
  if (!String(rb.note).includes('totalResults=80132') || !String(rb.note).includes('no drift') || !String(rb.note).includes('plugin-directory query scope')) throw new Error('wordpress-plugins readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('wordpress-plugins readback accepted/price');
  return rb as WordpressPluginsTrueReadback;
}

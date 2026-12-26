// Wikimedia Pageviews 真读回读校验（CMD254·liudi-real-s3ba-1225）
// 逐 article 官方 per-article en.wikipedia/all-access/user/
// {article}/daily/20261223/20261223 真抓 3/3 HTTP200，
// article/views 与目录卡 match 3/3；top 清单口径为 agent=user，
// all-agents 含 spider/automated 数不同，如实登记不混口径；
// top endpoint 复抓字节级相同 sha e95150c7。
import type { WikimediaPageviewsCatalogCard } from './wikimedia-pageviews-catalog-card';
export interface WikimediaPageviewsReadbackEntry { article: string; views: number; rank: number; project: string; access: string; agent: string; timestamp: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface WikimediaPageviewsTrueReadback { source: 'wikimedia-pageviews'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: WikimediaPageviewsReadbackEntry[]; accepted: false; price: null; }
export function validateWikimediaPageviewsTrueReadback(card: WikimediaPageviewsCatalogCard, rb: any): WikimediaPageviewsTrueReadback {
  if (!rb || rb.source !== 'wikimedia-pageviews' || rb.trueReadback !== 'done') throw new Error('wikimedia-pageviews readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('wikimedia-pageviews readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('wikimedia-pageviews readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.article !== c.article || e.views !== c.views || e.rank !== c.rank || e.project !== 'en.wikipedia' || e.access !== 'all-access' || e.agent !== 'user' || e.timestamp !== '2026122300' || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`wikimedia-pageviews readback entry mismatch ${e.article}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('wikimedia-pageviews readback accepted/price');
  return rb as WikimediaPageviewsTrueReadback;
}

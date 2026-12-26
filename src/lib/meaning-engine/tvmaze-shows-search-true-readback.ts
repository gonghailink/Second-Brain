// TVmaze 电视节目检索真读回读校验（CMD254·liudi-real-s6f4-1225）
// 清单复抓 12721B sha 与目录卡全等、totalResults=10 未漂移
// （q=climate 检索返回数组长度口径，接口未给 total 字段不冒充
// 全部匹配总数，样本清单前三条非全部 TVmaze 节目明细）；
// 逐 id 官方 /shows/{id} 真抓 3/3 HTTP200，
// id/name/type/language/status/premiered 与目录卡 match 3/3；
// 样本不收 summary/image/url/network。
import type { TvmazeShowsCatalogCard } from './tvmaze-shows-search-catalog-card';
export interface TvmazeShowsReadbackEntry { id: number; name: string; type: string; language: string; status: string; premiered: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface TvmazeShowsTrueReadback { source: 'tvmaze-shows-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: TvmazeShowsReadbackEntry[]; accepted: false; price: null; }
export function validateTvmazeShowsTrueReadback(card: TvmazeShowsCatalogCard, rb: any): TvmazeShowsTrueReadback {
  if (!rb || rb.source !== 'tvmaze-shows-search' || rb.trueReadback !== 'done') throw new Error('tvmaze-shows-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('tvmaze-shows-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 10 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('tvmaze-shows-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.type !== c.type || e.language !== c.language || e.status !== c.status || e.premiered !== c.premiered || 'summary' in e || 'image' in e || 'url' in e || 'network' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`tvmaze-shows-search readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('tvmaze-shows-search readback accepted/price');
  return rb as TvmazeShowsTrueReadback;
}

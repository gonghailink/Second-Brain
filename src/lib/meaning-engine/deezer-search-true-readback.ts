// Deezer 音乐检索真读回读校验（CMD254·liudi-real-s2d6-1225）
// 清单复抓 6461B、total=298 未漂移（q=climate 查询口径，样本
// 第一页三条非全部曲目明细）；复抓 sha 与目录卡不同——签名
// preview 链接 exp/hmac 每次轮换，如实登记不冒充全等；逐 id
// 官方 /track/{id} 复抓 3/3 HTTP200，id/title/duration/rank/
// explicitLyrics 与目录卡 match 3/3；样本不收艺人/专辑/link/
// preview/isrc。
import type { DeezerCatalogCard } from './deezer-search-catalog-card';
export interface DeezerReadbackEntry { id: number; title: string; duration: number; rank: number; explicitLyrics: boolean; trackBytes: number; trackSha256: string; httpStatus: number; match: boolean; }
export interface DeezerTrueReadback { source: 'deezer-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; note: string; trueReadback: 'done'; entries: DeezerReadbackEntry[]; accepted: false; price: null; }
export function validateDeezerTrueReadback(card: DeezerCatalogCard, rb: any): DeezerTrueReadback {
  if (!rb || rb.source !== 'deezer-search' || rb.trueReadback !== 'done') throw new Error('deezer-search readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('deezer-search readback catalog sha mismatch');
  if (rb.refetchSha256 === card.sha256 || !/^[0-9a-f]{64}$/.test(rb.refetchSha256) || !String(rb.note).includes('signed preview')) throw new Error('deezer-search readback refetch sha drift not honestly recorded');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 298 || rb.refetchBytes !== 6461 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('deezer-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.duration !== c.duration || e.rank !== c.rank || e.explicitLyrics !== c.explicitLyrics || !(e.trackBytes > 0) || !/^[0-9a-f]{64}$/.test(e.trackSha256) || 'artist' in e || 'album' in e || 'link' in e || 'preview' in e || 'isrc' in e || e.match !== true || e.httpStatus !== 200) throw new Error(`deezer-search readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('deezer-search readback accepted/price');
  return rb as DeezerTrueReadback;
}

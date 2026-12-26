// MusicBrainz 艺术家元数据真读回读校验（CMD254·liudi-real-s3k2-1225）
// 官方端点复抓 HTTP200 17865B 与目录卡同字节，sha 仅因 created
// 时间戳字段不同如实记漂移；身份 id/name/type/country match 3/3；
// 搜索 score 一处 71→70 漂移如实记（相关度非身份）；
// totalResults=137383 接口给数 count 查询口径不变；
// 样本只收 id/name/type/country/score，不收 aliases/isnis/area/
// life-span 明细。首两次复抓 HTTP503 server busy 如实记不绕。
import type { MusicBrainzArtistsCatalogCard } from './musicbrainz-artists-catalog-card';
export interface MusicBrainzArtistsReadbackEntry { id: string; name: string; type: string; country: string; refetchScore: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MusicBrainzArtistsTrueReadback { source: 'musicbrainz-artists'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: MusicBrainzArtistsReadbackEntry[]; accepted: false; price: null; }
export function validateMusicBrainzArtistsTrueReadback(card: MusicBrainzArtistsCatalogCard, rb: any): MusicBrainzArtistsTrueReadback {
  if (!rb || rb.source !== 'musicbrainz-artists' || rb.trueReadback !== 'done') throw new Error('musicbrainz-artists readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('musicbrainz-artists readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 137383 || rb.refetchTotalResults !== card.totalResults || rb.refetchBytes !== 17865 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== 'af2486c1d27926c113013cc9416976aadf04b9110d3c4759e77b7f1e61ae1844' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('musicbrainz-artists readback counts');
  const expectedScores = [100, 70, 69];
  rb.entries.forEach((e: any, i: number) => {
    if (e.id !== card.entries[i].id || e.name !== card.entries[i].name || e.type !== card.entries[i].type || e.country !== card.entries[i].country || e.refetchScore !== expectedScores[i] || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`musicbrainz-artists readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('71->70') || !String(rb.note).includes('HTTP503')) throw new Error('musicbrainz-artists readback drift note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('musicbrainz-artists readback accepted/price');
  return rb as MusicBrainzArtistsTrueReadback;
}

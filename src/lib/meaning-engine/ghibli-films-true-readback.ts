// Studio Ghibli 影片真读回读校验（CMD254·liudi-real-s3i6-1225）
// 官方端点复抓 HTTP200 5391B sha 与目录卡全等、
// 接口未给总数 totalResults=null 不垫数未漂移；
// 前三条 id/title/director/releaseYear/runningTimeMinutes/
// rtScore 与目录卡 match 3/3；
// 样本不收 description/image/movie_banner/people 外链明细。
import type { GhibliFilmsCatalogCard } from './ghibli-films-catalog-card';
export interface GhibliFilmsReadbackEntry { id: string; title: string; director: string; releaseYear: number; runningTimeMinutes: number; rtScore: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface GhibliFilmsTrueReadback { source: 'ghibli-films'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchSha256: string; trueReadback: 'done'; entries: GhibliFilmsReadbackEntry[]; accepted: false; price: null; }
export function validateGhibliFilmsTrueReadback(card: GhibliFilmsCatalogCard, rb: any): GhibliFilmsTrueReadback {
  if (!rb || rb.source !== 'ghibli-films' || rb.trueReadback !== 'done') throw new Error('ghibli-films readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('ghibli-films readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ghibli-films readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.director !== c.director || e.releaseYear !== c.releaseYear || e.runningTimeMinutes !== c.runningTimeMinutes || e.rtScore !== c.rtScore || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== card.bytes || e.refetchSha256 !== card.sha256) throw new Error(`ghibli-films readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ghibli-films readback accepted/price');
  return rb as GhibliFilmsTrueReadback;
}

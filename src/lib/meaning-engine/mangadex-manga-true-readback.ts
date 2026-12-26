// MangaDex 漫画目录真读回读校验（CMD254·liudi-real-s6k62-1225）
// 复抓官方 /manga?limit=3 HTTP200 11410B，total=96113
// 与目录卡全等；列表 live drift：目录前三 dc07/c301/510f，
// 复抓前三 dc07/b700(Phantom Busters)/c301，列表内
// match 2/3、510f 被新条目挤出前三，如实登记不藏。
// 再逐 id 复抓 /manga/{id} 三条，id/title/status
// match 3/3。refetchTotalResults=96113 为接口 total
// 漫画集合口径、非全部明细，只收 id/title/status，
// 不收 altTitles/description/tags 明细。
import type { MangaDexMangaCatalogCard } from './mangadex-manga-catalog-card';
export interface MangaDexMangaReadbackEntry { id: string; title: string; status: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface MangaDexMangaTrueReadback { source: 'mangadex-manga'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; listMatchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: MangaDexMangaReadbackEntry[]; note: string; accepted: false; price: null; }
const ENTRY_EVIDENCE: Record<string, { bytes: number; sha256: string }> = {
  'dc07afaa-643a-4bf4-a9d0-b21ecc101736': { bytes: 5388, sha256: 'e60d0b3f6dbaca9d0b9d8cf60267c38c2e981e4a6d2d9e1a23ceacee83d2a6e9' },
  'c3013005-5f29-4512-a9b1-2b3445865b03': { bytes: 2803, sha256: 'b31f702af4e2deefa4922621a76088b3b575901b015c661ce61277511a530f9c' },
  '510f29a8-99b4-46af-ba5e-916e96bc6f37': { bytes: 11998, sha256: '197c1380ad4f92fd1993dd74bf4bf5dbd83c551ca0edcf107928c2330c6162ea' },
};
export function validateMangaDexMangaTrueReadback(card: MangaDexMangaCatalogCard, rb: any): MangaDexMangaTrueReadback {
  if (!rb || rb.source !== 'mangadex-manga' || rb.trueReadback !== 'done') throw new Error('mangadex-manga readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('mangadex-manga readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.listMatchCount !== 2 || rb.refetchTotalResults !== 96113 || rb.refetchBytes !== 11410 || rb.refetchSha256 !== 'baca109695c7b4c6e11fc032d48825d57636bdd039159d9a4d9e10e1d23382fb' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('mangadex-manga readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    const ev = ENTRY_EVIDENCE[c.id];
    if (e.id !== c.id || e.title !== c.title || e.status !== c.status || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== ev.bytes || e.refetchSha256 !== ev.sha256) throw new Error(`mangadex-manga readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('list live drift') || !String(rb.note).includes('listMatchCount=2') || !String(rb.note).includes('refetch match 3/3') || !String(rb.note).includes('not all detailed')) throw new Error('mangadex-manga readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('mangadex-manga readback accepted/price');
  return rb as MangaDexMangaTrueReadback;
}

// FBI Wanted 名单 真读回读校验（CMD254·liudi-real-s6k70-1225）
// 复抓官方 api.fbi.gov/wanted/v1/list?pageSize=3，
// HTTP200 9810B，sha 与目录卡全等无漂移，
// uid/title/status match 3/3，实查 3 条第一页；
// total=1293 为名单集合口径
// refetchTotalResults=1293 明标非全部明细，
// ?pageSize=3 口径、非 FBI 通缉全集明细，
// 不收 dates_of_birth_used/caution/reward_text 个人明细。
import type { FbiWantedCatalogCard } from './fbi-wanted-catalog-card';
export interface FbiWantedReadbackEntry { uid: string; title: string; status: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface FbiWantedTrueReadback { source: 'fbi-wanted'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 1293; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: FbiWantedReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateFbiWantedTrueReadback(card: FbiWantedCatalogCard, rb: any): FbiWantedTrueReadback {
  if (!rb || rb.source !== 'fbi-wanted' || rb.trueReadback !== 'done') throw new Error('fbi-wanted readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('fbi-wanted readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 1293 || rb.refetchBytes !== 9810 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('fbi-wanted readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.uid !== c.uid || e.title !== c.title || e.status !== c.status || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`fbi-wanted readback entry mismatch ${e.uid}`);
  });
  if (!String(rb.note).includes('?pageSize=3 query scope') || !String(rb.note).includes('not whole FBI wanted corpus') || !String(rb.note).includes('uid/title/status only') || !String(rb.note).includes('personal detail excluded')) throw new Error('fbi-wanted readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('fbi-wanted readback accepted/price');
  return rb as FbiWantedTrueReadback;
}

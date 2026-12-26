// Bright Sky DWD气象站源目录 真读回读校验（CMD254·liudi-real-s2m73-1225）
// 复抓 api.brightsky.dev/sources?lat=52.52&lon=13.405，HTTP200
// 67158B 同目录卡字节，sha 异系活数据漂移（预报
// first/last_record 窗口移动），id/dwdStationId/stationName
// match 3/3，实查数组长 251 样本前三；sources 数组未给
// 总数字段 refetchTotalResults=null 不垫数，/sources 查询
// 口径、非 Bright Sky 全集，不收 lat/lon/height/distance/
// observation_type 明细。
import type { BrightskySourcesCatalogCard } from './brightsky-sources-catalog-card';
export interface BrightskySourcesReadbackEntry { id: number; dwdStationId: string; stationName: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface BrightskySourcesTrueReadback { source: 'brightsky-sources'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: BrightskySourcesReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateBrightskySourcesTrueReadback(card: BrightskySourcesCatalogCard, rb: any): BrightskySourcesTrueReadback {
  if (!rb || rb.source !== 'brightsky-sources' || rb.trueReadback !== 'done') throw new Error('brightsky-sources readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('brightsky-sources readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 67158 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== 'c214e21a0de1a13e94b3338fd45c27496e3d87930eca501e93d0b2262dcce13c' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('brightsky-sources readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.dwdStationId !== c.dwdStationId || e.stationName !== c.stationName || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`brightsky-sources readback entry mismatch ${e.id}`);
  });
  if (!String(rb.note).includes('/sources query scope') || !String(rb.note).includes('not whole Bright Sky') || !String(rb.note).includes('id/dwdStationId/stationName only') || !String(rb.note).includes('live-data drift')) throw new Error('brightsky-sources readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('brightsky-sources readback accepted/price');
  return rb as BrightskySourcesTrueReadback;
}

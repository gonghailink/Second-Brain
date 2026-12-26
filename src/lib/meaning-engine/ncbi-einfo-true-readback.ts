// NCBI EInfo 数据库目录 真读回读校验（CMD254·liudi-real-s6k82-1225）
// 复抓 eutils.ncbi.nlm.nih.gov einfo.fcgi?retmode=json
// HTTP200 462B，sha256 与目录卡全等无漂移，
// name match 3/3。接口未给总数字段，
// refetchTotalResults=null 不垫数，dblist 数组长 38
// 为抓取口径、einfo 口径非 NCBI 全集，
// 不收 dbinfo 明细。
import type { NcbiEinfoCatalogCard } from './ncbi-einfo-catalog-card';
export interface NcbiEinfoReadbackEntry { name: string; httpStatus: number; match: boolean; }
export interface NcbiEinfoTrueReadback { source: 'ncbi-einfo'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: NcbiEinfoReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateNcbiEinfoTrueReadback(card: NcbiEinfoCatalogCard, rb: any): NcbiEinfoTrueReadback {
  if (!rb || rb.source !== 'ncbi-einfo' || rb.trueReadback !== 'done') throw new Error('ncbi-einfo readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ncbi-einfo readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 462 || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ncbi-einfo readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || Object.keys(e).length !== 3 || e.match !== true || e.httpStatus !== 200) throw new Error(`ncbi-einfo readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('einfo query scope') || !String(rb.note).includes('not whole NCBI') || !String(rb.note).includes('name only') || !String(rb.note).includes('identical to catalog')) throw new Error('ncbi-einfo readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('ncbi-einfo readback accepted/price');
  return rb as NcbiEinfoTrueReadback;
}

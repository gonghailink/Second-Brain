// NASA 系外行星档案 ps 表真读回读校验（CMD254·liudi-real-s1m31-1225）
// 复抓官方 TAP top-3 查询，HTTP200 257B，sha 与目录卡全等无漂移；
// plName/hostname/discYear match 3/3。totalResults=null 接口未给总数
// 不垫数、非 ps 表全集，样本前三非全部明细，不收轨道/质量/半径明细列。
import type { ExoplanetArchivePsCatalogCard } from './exoplanet-archive-ps-catalog-card';
export interface ExoplanetArchivePsReadbackEntry { plName: string; hostname: string; discYear: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ExoplanetArchivePsTrueReadback { source: 'exoplanet-archive-ps'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ExoplanetArchivePsReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateExoplanetArchivePsTrueReadback(card: ExoplanetArchivePsCatalogCard, rb: any): ExoplanetArchivePsTrueReadback {
  if (!rb || rb.source !== 'exoplanet-archive-ps' || rb.trueReadback !== 'done') throw new Error('exoplanet-archive-ps readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('exoplanet-archive-ps readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 257 || rb.refetchSha256 !== 'bbfdc3987f0bc6563fbb4ed5742d12ab2a620e78d7908722fe87897ba45e3c33' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('exoplanet-archive-ps readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.plName !== c.plName || e.hostname !== c.hostname || e.discYear !== c.discYear || Object.keys(e).length !== 7 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`exoplanet-archive-ps readback entry mismatch ${e.plName}`);
  });
  if (!String(rb.note).includes('totalResults=null') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not ps table whole set')) throw new Error('exoplanet-archive-ps readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('exoplanet-archive-ps readback accepted/price');
  return rb as ExoplanetArchivePsTrueReadback;
}

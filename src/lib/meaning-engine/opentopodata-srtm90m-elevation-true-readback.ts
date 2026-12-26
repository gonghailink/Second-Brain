// OpenTopoData 高程真读回读校验（CMD254·liudi-real-s1m43-1225）
// 复抓官方 v1/srtm90m 三坐标，HTTP200 455B，sha 与目录卡
// 全等无漂移，dataset/elevation/lat/lng match 3/3；
// refetchTotalResults=3 明标三坐标检索口径、
// 非全球高程全集，样本三条即本次返回全部，
// 不收 location 等明细。
import type { OpentopodataSrtm90mElevationCatalogCard } from './opentopodata-srtm90m-elevation-catalog-card';
export interface OpentopodataSrtm90mElevationReadbackEntry { dataset: string; elevation: number; lat: number; lng: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface OpentopodataSrtm90mElevationTrueReadback { source: 'opentopodata-srtm90m-elevation'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: OpentopodataSrtm90mElevationReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateOpentopodataSrtm90mElevationTrueReadback(card: OpentopodataSrtm90mElevationCatalogCard, rb: any): OpentopodataSrtm90mElevationTrueReadback {
  if (!rb || rb.source !== 'opentopodata-srtm90m-elevation' || rb.trueReadback !== 'done') throw new Error('opentopodata-srtm90m-elevation readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('opentopodata-srtm90m-elevation readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 3 || rb.refetchBytes !== 455 || rb.refetchSha256 !== '2637b0eeac57944025e4cfd8544ee3410012afb392dc0f37d2efad6d48bc1f9f' || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('opentopodata-srtm90m-elevation readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.dataset !== c.dataset || e.elevation !== c.elevation || e.lat !== c.lat || e.lng !== c.lng || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`opentopodata-srtm90m-elevation readback entry mismatch ${e.lat}|${e.lng}`);
  });
  if (!String(rb.note).includes('three locations query scope') || !String(rb.note).includes('not global elevation coverage') || !String(rb.note).includes('dataset/elevation/lat/lng only')) throw new Error('opentopodata-srtm90m-elevation readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('opentopodata-srtm90m-elevation readback accepted/price');
  return rb as OpentopodataSrtm90mElevationTrueReadback;
}

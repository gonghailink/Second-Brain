// Hex.pm 包搜索真读回读校验（CMD254·liudi-real-s3k10-1225）
// 复抓官方端点 /api/packages?search=phoenix HTTP200 343150B 同字节数，
// 身份 name/version/repository/licenses/downloadsAll match 3/3；
// sha 与目录卡不同（后排条目漂移，前三 downloads 未变）如实记；
// 接口未给总数 totalResults=null 不垫数。
import type { HexCatalogCard } from './hex-packages-catalog-card';
export interface HexReadbackEntry { name: string; latestVersion: string; latestStableVersion: string; repository: string; licenses: string[]; downloadsAll: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HexTrueReadback { source: 'hex-packages'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: HexReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateHexTrueReadback(card: HexCatalogCard, rb: any): HexTrueReadback {
  if (!rb || rb.source !== 'hex-packages' || rb.trueReadback !== 'done') throw new Error('hex readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('hex readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 343150 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== 'c62db2a1653d205355148a7ea3b4cce9a1d4d1a870f2f5a08cba63c81f7672db' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('hex readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.name !== c.name || e.latestVersion !== c.latestVersion || e.latestStableVersion !== c.latestStableVersion || e.repository !== c.repository || JSON.stringify(e.licenses) !== JSON.stringify(c.licenses) || e.downloadsAll !== c.downloadsAll || Object.keys(e).length !== 10 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`hex readback entry mismatch ${e.name}`);
  });
  if (!String(rb.note).includes('totalResults=null')) throw new Error('hex readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('hex readback accepted/price');
  return rb as HexTrueReadback;
}

// TfL 伦敦地铁真读回读校验（CMD254·liudi-real-s2aq-1225）
// 逐线官方 api.tfl.gov.uk/Line/{id}/Status 真抓 3/3 HTTP200，
// id/name/modeName/statusSeverity/statusSeverityDescription
// 与目录卡全字段 match 3/3（线路状态为抓取时刻快照，本次复抓
// 状态未漂移；漂移时须如实登记不得藏）。
import type { TflTubeCatalogCard } from './tfl-tube-catalog-card';
export interface TflTubeReadbackEntry { id: string; name: string; modeName: string; statusSeverity: number; statusSeverityDescription: string; httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface TflTubeTrueReadback { source: 'tfl-tube-status'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: TflTubeReadbackEntry[]; accepted: false; price: null; }
export function validateTflTubeTrueReadback(card: TflTubeCatalogCard, rb: any): TflTubeTrueReadback {
  if (!rb || rb.source !== 'tfl-tube-status' || rb.trueReadback !== 'done') throw new Error('tfl readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('tfl readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('tfl readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.modeName !== c.modeName || e.statusSeverity !== c.statusSeverity || e.statusSeverityDescription !== c.statusSeverityDescription || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`tfl readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('tfl readback accepted/price');
  return rb as TflTubeTrueReadback;
}

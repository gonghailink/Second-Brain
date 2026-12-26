// JPL CAD 真读回读校验（CMD254·liudi-real-s1c5-1225）
// 逐 designation 官方 cad.api?des= 真抓 3/3 HTTP200，全字段与目录卡
// match 3/3；清单复抓 734B sha 与目录卡全等、totalResults=31 未漂移
// （cad.api?limit=3 默认查询窗口径，样本前三条非全部接近明细）；
// 不收轨道不确定度明细。
import type { JplCadCatalogCard } from './jpl-cad-catalog-card';
export interface JplCadReadbackEntry { designation: string; orbitId: string; closeApproachDate: string; distanceAu: number; velocityRelKmS: number; absoluteMagnitudeH: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface JplCadTrueReadback { source: 'jpl-cad'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: JplCadReadbackEntry[]; accepted: false; price: null; }
export function validateJplCadTrueReadback(card: JplCadCatalogCard, rb: any): JplCadTrueReadback {
  if (!rb || rb.source !== 'jpl-cad' || rb.trueReadback !== 'done') throw new Error('jpl-cad readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('jpl-cad readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 31 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('jpl-cad readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.designation !== c.designation || e.orbitId !== c.orbitId || e.closeApproachDate !== c.closeApproachDate || e.distanceAu !== c.distanceAu || e.velocityRelKmS !== c.velocityRelKmS || e.absoluteMagnitudeH !== c.absoluteMagnitudeH || 'orbitUncertainty' in e || 'description' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`jpl-cad readback entry mismatch ${e.designation}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('jpl-cad readback accepted/price');
  return rb as JplCadTrueReadback;
}

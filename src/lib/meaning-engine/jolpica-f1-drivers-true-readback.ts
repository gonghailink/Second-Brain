// Jolpica F1 车手真读回读校验（CMD254·liudi-real-s1e9-1225）
// 清单复抓 809B sha 与目录卡全等、totalResults=37 未漂移
// （MRData.total 2026 赛季车手清单口径，样本清单前三条非全部
// F1 历史车手明细）；逐 driverId 官方 /ergast/f1/drivers/{id}.json
// 真抓 3/3 HTTP200，driverId/code/nationality/permanentNumber
// 与目录卡 match 3/3；样本不收姓名/出生日期/url。
import type { JolpicaCatalogCard } from './jolpica-f1-drivers-catalog-card';
export interface JolpicaReadbackEntry { driverId: string; code: string; nationality: string; permanentNumber: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface JolpicaTrueReadback { source: 'jolpica-f1-drivers'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: JolpicaReadbackEntry[]; accepted: false; price: null; }
export function validateJolpicaTrueReadback(card: JolpicaCatalogCard, rb: any): JolpicaTrueReadback {
  if (!rb || rb.source !== 'jolpica-f1-drivers' || rb.trueReadback !== 'done') throw new Error('jolpica-f1-drivers readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('jolpica-f1-drivers readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 37 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('jolpica-f1-drivers readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.driverId !== c.driverId || e.code !== c.code || e.nationality !== c.nationality || e.permanentNumber !== c.permanentNumber || 'givenName' in e || 'familyName' in e || 'dateOfBirth' in e || 'url' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`jolpica-f1-drivers readback entry mismatch ${e.driverId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('jolpica-f1-drivers readback accepted/price');
  return rb as JolpicaTrueReadback;
}

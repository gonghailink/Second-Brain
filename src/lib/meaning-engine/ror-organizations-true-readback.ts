// ROR 真读回读校验（CMD254·liudi-real-s6bp-1225）
// 逐 id 官方 api.ror.org/v2/organizations/{id} 复抓 3/3 HTTP200
// （1360/2236/974B），id/name/status/types/countryCode/established
// 与目录卡全字段 match 3/3；totalResults=602 仍为 number_of_results、
// country_code="GB" AND types="education" 查询口径，样本为第一页
// 前三条，非全部 ROR 机构明细；样本不收地址坐标与外部标识。
import type { RorOrganizationsCatalogCard } from './ror-organizations-catalog-card';
export interface RorReadbackEntry { id: string; name: string; status: string; types: string[]; countryCode: string; established: number | null; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface RorTrueReadback { source: 'ror-organizations'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: RorReadbackEntry[]; accepted: false; price: null; }
export function validateRorTrueReadback(card: RorOrganizationsCatalogCard, rb: any): RorTrueReadback {
  if (!rb || rb.source !== 'ror-organizations' || rb.trueReadback !== 'done') throw new Error('ror readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ror readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ror readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.name !== c.name || e.status !== c.status || JSON.stringify(e.types) !== JSON.stringify(c.types) || e.countryCode !== c.countryCode || e.established !== c.established || 'address' in e || 'coordinates' in e || 'externalIds' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`ror readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ror readback accepted/price');
  return rb as RorTrueReadback;
}

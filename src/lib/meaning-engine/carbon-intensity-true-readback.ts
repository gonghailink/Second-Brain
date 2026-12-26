// 碳强度真读回读校验（CMD254·liudi-real-s3ag-1225）
// 同官方 endpoint 复抓 HTTP200/442B，响应与目录卡样本逐字节一致
// （sha256 同为 d1cb9580…862c），3/3 区间全字段 match。
import type { CarbonIntensityCatalogCard } from './carbon-intensity-catalog-card';
import type { CarbonIntensityEntry } from './carbon-intensity-catalog-draft';
export interface CarbonReadbackEntry extends CarbonIntensityEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface CarbonTrueReadback { source: 'carbon-intensity-gb'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: CarbonReadbackEntry[]; accepted: false; price: null; }
export function validateCarbonTrueReadback(card: CarbonIntensityCatalogCard, rb: any): CarbonTrueReadback {
  if (!rb || rb.source !== 'carbon-intensity-gb' || rb.trueReadback !== 'done') throw new Error('carbon readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('carbon readback catalog sha mismatch');
  if (rb.refetchSha256 !== card.sha256 || rb.refetchBytes !== card.bytes) throw new Error('carbon readback refetch not byte-identical');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('carbon readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.from !== c.from || e.to !== c.to || e.forecast !== c.forecast || e.actual !== c.actual || e.index !== c.index || e.match !== true || e.httpStatus !== 200 || e.sha256 !== card.sha256) throw new Error(`carbon readback entry mismatch ${e.from}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('carbon readback accepted/price');
  return rb as CarbonTrueReadback;
}

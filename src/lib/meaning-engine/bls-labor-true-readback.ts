// BLS 真读回读校验（CMD254·liudi-real-s3y-1225）
// 官方 api.bls.gov 同序列同窗口复抓，目录卡条目 match 3/3（字节同、
// sha 仅 responseTime 易变字段不同）；机构/标题取官方 data.bls.gov
// 序列页逐字：Series title (Seas) Unemployment Rate、Labor Force
// Statistics from the Current Population Survey、U.S. Bureau of Labor Statistics。
import type { BlsLaborCatalogCard } from './bls-labor-catalog-card';
import type { BlsLaborEntry } from './bls-labor-catalog-draft';
export interface BlsReadbackEntry extends BlsLaborEntry { httpStatus: number; bytes: number; sha256: string; match: boolean; }
export interface BlsTrueReadback { source: 'bls-labor'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; seriesTitle: string; institution: string; survey: string; entries: BlsReadbackEntry[]; accepted: false; price: null; }
export function validateBlsTrueReadback(card: BlsLaborCatalogCard, rb: any): BlsTrueReadback {
  if (!rb || rb.source !== 'bls-labor' || rb.trueReadback !== 'done') throw new Error('bls readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('bls readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('bls readback counts');
  if (rb.seriesTitle !== '(Seas) Unemployment Rate' || rb.institution !== 'U.S. Bureau of Labor Statistics' || !String(rb.survey).includes('Current Population Survey')) throw new Error('bls readback institution/title');
  if (!rb.seriesPage || rb.seriesPage.url !== 'https://data.bls.gov/timeseries/LNS14000000' || rb.seriesPage.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(rb.seriesPage.sha256)) throw new Error('bls readback series page evidence');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.seriesId !== c.seriesId || e.year !== c.year || e.period !== c.period || e.periodName !== c.periodName || e.value !== c.value || e.latest !== c.latest || e.match !== true || e.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`bls readback entry mismatch ${e.seriesId}:${e.year}-${e.period}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('bls readback accepted/price');
  return rb as BlsTrueReadback;
}

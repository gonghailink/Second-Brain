// IMF DataMapper 指标目录真读回读校验（CMD254·liudi-real-s6k3-1225）
// 官方端点复抓 HTTP200 48417B，sha 与目录卡全等无漂移；
// 样本前三指标 NGDP_RPCH/NGDPD/NGDPDPC match 3/3；
// 接口未给总数 totalResults=null 不垫数（indicators 目录口径）；
// 样本只收 code/label/unit/dataset，不收 description/last-modified。
import type { ImfIndicatorsCatalogCard } from './imf-indicators-catalog-card';
export interface ImfIndicatorsReadbackEntry { code: string; label: string; unit: string; dataset: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface ImfIndicatorsTrueReadback { source: 'imf-indicators'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: null; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: ImfIndicatorsReadbackEntry[]; accepted: false; price: null; }
export function validateImfIndicatorsTrueReadback(card: ImfIndicatorsCatalogCard, rb: any): ImfIndicatorsTrueReadback {
  if (!rb || rb.source !== 'imf-indicators' || rb.trueReadback !== 'done') throw new Error('imf-indicators readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('imf-indicators readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== null || rb.refetchBytes !== 48417 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== card.sha256 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('imf-indicators readback counts');
  rb.entries.forEach((e: any, i: number) => {
    if (e.code !== card.entries[i].code || e.label !== card.entries[i].label || e.unit !== card.entries[i].unit || e.dataset !== card.entries[i].dataset || Object.keys(e).length !== 8 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`imf-indicators readback entry mismatch ${e.code}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('imf-indicators readback accepted/price');
  return rb as ImfIndicatorsTrueReadback;
}

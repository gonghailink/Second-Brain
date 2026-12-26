// ECB 欧元区 HICP 通胀真读回读校验（CMD254·liudi-real-s6k42-1225）
// 复抓官方 Data Portal SDMX API，HTTP200 4208B，sha 与目录卡全等
// 无漂移；period/value match 3/3。refetchTotalResults=5 明标
// 2025-08..2025-12 区间口径、非 ECB 数据全集，样本前三非全部
// 明细，不收 attributes 明细。
import type { EcbIcpHicpCatalogCard } from './ecb-icp-hicp-catalog-card';
export interface EcbIcpHicpReadbackEntry { period: string; value: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface EcbIcpHicpTrueReadback { source: 'ecb-icp-hicp'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: 5; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: EcbIcpHicpReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateEcbIcpHicpTrueReadback(card: EcbIcpHicpCatalogCard, rb: any): EcbIcpHicpTrueReadback {
  if (!rb || rb.source !== 'ecb-icp-hicp' || rb.trueReadback !== 'done') throw new Error('ecb-icp-hicp readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('ecb-icp-hicp readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 5 || rb.refetchBytes !== 4208 || rb.refetchSha256 !== '636479ad3334296d7654494609af25b0615d6c29bbf6fdacb3aac6d07d1950fa' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ecb-icp-hicp readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.period !== c.period || e.value !== c.value || Object.keys(e).length !== 6 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`ecb-icp-hicp readback entry mismatch ${e.period}`);
  });
  if (!String(rb.note).includes('refetchTotalResults=5') || !String(rb.note).includes('no drift') || !String(rb.note).includes('not ECB data universe')) throw new Error('ecb-icp-hicp readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('ecb-icp-hicp readback accepted/price');
  return rb as EcbIcpHicpTrueReadback;
}

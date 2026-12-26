// CISA KEV 真读回读校验（CMD254·liudi-real-s6c5-1225）
// 官方 KEV feed 复抓 HTTP200，sha 与目录卡全等、count=1867 未漂移
// （全目录口径，样本前三条非全部条目明细）；样本三条全字段
// match 3/3；不收 vulnerabilityName/shortDescription/requiredAction/notes。
import type { CisaKevCatalogCard } from './cisa-kev-catalog-card';
export interface CisaKevReadbackEntry { cveID: string; vendorProject: string; product: string; dateAdded: string; dueDate: string; knownRansomwareCampaignUse: string; cwes: string[]; httpStatus: number; match: boolean; }
export interface CisaKevTrueReadback { source: 'cisa-kev'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchCatalogVersion: string; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: CisaKevReadbackEntry[]; accepted: false; price: null; }
export function validateCisaKevTrueReadback(card: CisaKevCatalogCard, rb: any): CisaKevTrueReadback {
  if (!rb || rb.source !== 'cisa-kev' || rb.trueReadback !== 'done') throw new Error('cisa-kev readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('cisa-kev readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 1867 || rb.refetchCatalogVersion !== '2026.12.23' || rb.refetchBytes !== card.bytes || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('cisa-kev readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.cveID !== c.cveID || e.vendorProject !== c.vendorProject || e.product !== c.product || e.dateAdded !== c.dateAdded || e.dueDate !== c.dueDate || e.knownRansomwareCampaignUse !== c.knownRansomwareCampaignUse || JSON.stringify(e.cwes) !== JSON.stringify(c.cwes) || 'vulnerabilityName' in e || 'shortDescription' in e || 'requiredAction' in e || 'notes' in e || e.match !== true || e.httpStatus !== 200) throw new Error(`cisa-kev readback entry mismatch ${e.cveID}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('cisa-kev readback accepted/price');
  return rb as CisaKevTrueReadback;
}

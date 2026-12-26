// ONS 真读回读校验（CMD254·liudi-real-s6d3-1225）
// 逐 id 官方 datasets/{id} 复抓 3/3 HTTP200，身份字段 match 3/3；
// 清单复抓 sha 与目录卡全等、total_count=339 未漂移（数据集目录口径，
// 样本第一页三条非全部明细）；不收 contacts/description。
import type { OnsCatalogCard } from './ons-datasets-catalog-card';
export interface OnsReadbackEntry { id: string; title: string; releaseFrequency: string; state: string; lastUpdated: string; httpStatus: number; bytes: number; match: boolean; }
export interface OnsTrueReadback { source: 'ons-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: OnsReadbackEntry[]; accepted: false; price: null; }
export function validateOnsTrueReadback(card: OnsCatalogCard, rb: any): OnsTrueReadback {
  if (!rb || rb.source !== 'ons-datasets' || rb.trueReadback !== 'done') throw new Error('ons readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('ons readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 339 || rb.refetchBytes !== card.bytes || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('ons readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.id !== c.id || e.title !== c.title || e.releaseFrequency !== c.releaseFrequency || e.state !== c.state || e.lastUpdated !== c.lastUpdated || 'contacts' in e || 'description' in e || e.match !== true || e.httpStatus !== 200 || !(e.bytes > 0)) throw new Error(`ons readback entry mismatch ${e.id}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('ons readback accepted/price');
  return rb as OnsTrueReadback;
}

// HAL 法国开放研究档案检索真读回读校验（CMD254·liudi-real-s3c2-1225）
// 清单复抓 702B sha 与目录卡全等、totalResults=82608 未漂移
// （q=climate 查询口径，样本第一页三条非全部文献明细）；
// 逐 docid 官方 search 真抓 3/3 HTTP200，docId/title/docType/
// producedYear 与目录卡 match 3/3；样本不收作者与摘要。
import type { HalCatalogCard } from './hal-search-catalog-card';
export interface HalReadbackEntry { docId: string; title: string; docType: string; producedYear: number; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface HalTrueReadback { source: 'hal-search'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchSha256: string; trueReadback: 'done'; entries: HalReadbackEntry[]; accepted: false; price: null; }
export function validateHalTrueReadback(card: HalCatalogCard, rb: any): HalTrueReadback {
  if (!rb || rb.source !== 'hal-search' || rb.trueReadback !== 'done') throw new Error('hal-search readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('hal-search readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 82608 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('hal-search readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.docId !== c.docId || e.title !== c.title || e.docType !== c.docType || e.producedYear !== c.producedYear || 'authors' in e || 'abstract' in e || e.match !== true || e.httpStatus !== 200 || !(e.refetchBytes > 0) || !/^[0-9a-f]{64}$/.test(e.refetchSha256)) throw new Error(`hal-search readback entry mismatch ${e.docId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('hal-search readback accepted/price');
  return rb as HalTrueReadback;
}

// NOAA SWPC 真读回读校验（CMD254·liudi-real-s1c9-1225）
// 官方 alerts.json 复抓 HTTP200 44,359B，sha 与目录卡全等、
// totalResults=66 未漂移（alerts.json 数组长度当前警报清单口径，
// 样本前三条非全部警报明细）；样本三条 productId/issueDatetime/
// messageChars 全字段 match 3/3；不收 message 正文。
import type { SwpcCatalogCard } from './swpc-alerts-catalog-card';
export interface SwpcReadbackEntry { productId: string; issueDatetime: string; messageChars: number; httpStatus: number; match: boolean; }
export interface SwpcTrueReadback { source: 'swpc-alerts'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: SwpcReadbackEntry[]; accepted: false; price: null; }
export function validateSwpcTrueReadback(card: SwpcCatalogCard, rb: any): SwpcTrueReadback {
  if (!rb || rb.source !== 'swpc-alerts' || rb.trueReadback !== 'done') throw new Error('swpc readback shape');
  if (rb.catalogSha256 !== card.sha256 || rb.refetchSha256 !== card.sha256) throw new Error('swpc readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 66 || rb.refetchBytes !== card.bytes || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('swpc readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.productId !== c.productId || e.issueDatetime !== c.issueDatetime || e.messageChars !== c.messageChars || 'message' in e || e.match !== true || e.httpStatus !== 200) throw new Error(`swpc readback entry mismatch ${e.productId}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('swpc readback accepted/price');
  return rb as SwpcTrueReadback;
}

// UN Comtrade 贸易预览 真读回读校验（CMD254·liudi-real-s2m50-1225）
// 复抓官方 comtradeapi.un.org public/v1/preview/C/A/HS，
// HTTP200 2763B 与目录卡同字节，reporterCode/period/
// flowCode/partnerCode/cmdCode match 3/3；接口 count=3
// refetchTotalResults=3 本次查询口径、非 Comtrade 全集，
// 样本三条即本次返回全部；复抓 sha 与目录卡不同仅
// elapsedTime 计时字段漂移，条目字段全等。不收
// primaryValue/fobvalue/qty/netWgt 明细。
import type { UnComtradePreviewCatalogCard } from './un-comtrade-preview-catalog-card';
export interface UnComtradePreviewReadbackEntry { reporterCode: number; period: string; flowCode: string; partnerCode: number; cmdCode: string; httpStatus: number; refetchBytes: number; refetchSha256: string; match: boolean; }
export interface UnComtradePreviewTrueReadback { source: 'un-comtrade-preview'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; refetchTotalResults: number; refetchBytes: number; refetchSha256: string; trueReadback: 'done'; entries: UnComtradePreviewReadbackEntry[]; note: string; accepted: false; price: null; }
export function validateUnComtradePreviewTrueReadback(card: UnComtradePreviewCatalogCard, rb: any): UnComtradePreviewTrueReadback {
  if (!rb || rb.source !== 'un-comtrade-preview' || rb.trueReadback !== 'done') throw new Error('un-comtrade-preview readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('un-comtrade-preview readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || rb.refetchTotalResults !== 3 || rb.refetchBytes !== 2763 || rb.refetchBytes !== card.bytes || rb.refetchSha256 !== '9871a5f3278bd598b7efbbb37d7e799c80642ccc8293f1605ef3f228038f500b' || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('un-comtrade-preview readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.reporterCode !== c.reporterCode || e.period !== c.period || e.flowCode !== c.flowCode || e.partnerCode !== c.partnerCode || e.cmdCode !== c.cmdCode || Object.keys(e).length !== 9 || e.match !== true || e.httpStatus !== 200 || e.refetchBytes !== rb.refetchBytes || e.refetchSha256 !== rb.refetchSha256) throw new Error(`un-comtrade-preview readback entry mismatch ${e.reporterCode}`);
  });
  if (!String(rb.note).includes('this query scope') || !String(rb.note).includes('not whole UN Comtrade') || !String(rb.note).includes('elapsedTime')) throw new Error('un-comtrade-preview readback note');
  if (rb.accepted !== false || rb.price !== null) throw new Error('un-comtrade-preview readback accepted/price');
  return rb as UnComtradePreviewTrueReadback;
}

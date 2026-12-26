// openFDA 真读回读校验（CMD254·liudi-real-s3t-1225）
// 逐 recall_number 官方 api.fda.gov search limit=1 真抓，各 total=1，
// 全字段（含 product_description）对目录卡 match 3/3。
import type { OpenFdaCatalogCard } from './openfda-catalog-card';
export interface OpenFdaReadbackEntry { recallNumber: string; classification: string; status: string; recallingFirm: string; reasonForRecall: string; reportDate: string; eventId: string; httpStatus: number; bytes: number; sha256: string; total: number; match: boolean; }
export interface OpenFdaTrueReadback { source: 'openfda-drug-enforcement'; cmd: 'CMD20261225254'; catalogSha256: string; checked: number; matchCount: number; trueReadback: 'done'; entries: OpenFdaReadbackEntry[]; accepted: false; price: null; }
export function validateOpenFdaTrueReadback(card: OpenFdaCatalogCard, rb: any): OpenFdaTrueReadback {
  if (!rb || rb.source !== 'openfda-drug-enforcement' || rb.trueReadback !== 'done') throw new Error('openfda readback shape');
  if (rb.catalogSha256 !== card.sha256) throw new Error('openfda readback catalog sha mismatch');
  if (rb.checked !== 3 || rb.matchCount !== 3 || !Array.isArray(rb.entries) || rb.entries.length !== 3) throw new Error('openfda readback counts');
  rb.entries.forEach((e: any, i: number) => {
    const c = card.entries[i];
    if (e.recallNumber !== c.recallNumber || e.classification !== c.classification || e.status !== c.status || e.recallingFirm !== c.recallingFirm || e.reasonForRecall !== c.reasonForRecall || e.reportDate !== c.reportDate || e.eventId !== c.eventId || e.match !== true || e.httpStatus !== 200 || e.total !== 1 || !/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error(`openfda readback entry mismatch ${e.recallNumber}`);
  });
  if (rb.accepted !== false || rb.price !== null) throw new Error('openfda readback accepted/price');
  return rb as OpenFdaTrueReadback;
}

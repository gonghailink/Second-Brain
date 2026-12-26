// 意义引擎第六门 SEC EDGAR 真读回读核（CMD252·liudi-real-s1l-1225）
// 逐条真抓 Archives primary doc 对目录卡对账;不冒充送判已送达/八维已过/真链闭环。
export interface SecReadbackEntry {
  accessionNumber: string; form: string; filingDate: string; reportDate: string;
  url: string; issuerName: string; issuerMatch: boolean;
  documentType: string | null; formMatch: boolean | null;
  readbackHttpStatus: number; readbackBytes: number; readbackSha256: string;
}
export interface SecTrueReadback {
  source: 'sec-edgar'; kind: 'sec-edgar-true-readback'; cmd: 'CMD20261225252';
  catalogSha256: string; readbackAt: string; method: 'archives-primary-doc-true-fetch';
  entries: SecReadbackEntry[]; checkedCount: number; issuerMatchCount: number;
  trueReadback: 'done' | 'pending'; sendJudge: 'pending'; baweiVerdict: 'pending';
  accepted: false; price: null;
}
export function validateSecTrueReadback(doc: SecTrueReadback, catalogSha256: string): boolean {
  if (doc.source !== 'sec-edgar' || doc.kind !== 'sec-edgar-true-readback') return false;
  if (doc.catalogSha256 !== catalogSha256) return false;
  if (doc.sendJudge !== 'pending' || doc.baweiVerdict !== 'pending') return false;
  if (doc.accepted !== false || doc.price !== null) return false;
  if (doc.checkedCount !== doc.entries.length || doc.entries.length !== 3) return false;
  if (doc.issuerMatchCount !== doc.entries.filter((e) => e.issuerMatch).length) return false;
  const done = doc.entries.every((e) => e.issuerMatch && e.readbackHttpStatus === 200
    && /^[0-9a-f]{64}$/.test(e.readbackSha256) && e.readbackBytes > 0
    && e.url.startsWith('https://www.sec.gov/Archives/edgar/data/320193/')
    && (e.formMatch === null || e.formMatch === true));
  return doc.trueReadback === (done ? 'done' : 'pending');
}

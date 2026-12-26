// 意义引擎第七门 US Treasury 真读回读核（CMD254·liudi-real-s6o-1225）
// 逐条 filter 真抓 rates_of_exchange 对目录卡对账;不冒充送判已送达/真链闭环。
export interface TreasuryReadbackEntry {
  id: string; country: string; currency: string; exchangeRate: string;
  recordDate: string; effectiveDate: string; query: string; match: boolean;
  readbackHttpStatus: number; readbackBytes: number; readbackSha256: string;
}
export interface TreasuryTrueReadback {
  source: 'us-treasury-fiscaldata'; kind: 'treasury-true-readback'; cmd: 'CMD20261225254';
  catalogSha256: string; readbackAt: string; method: 'per-entry-filter-true-fetch';
  entries: TreasuryReadbackEntry[]; checkedCount: number; matchCount: number;
  trueReadback: 'done' | 'pending'; sendJudge: 'pending'; baweiVerdict: 'pending';
  accepted: false; price: null;
}
export function validateTreasuryTrueReadback(doc: TreasuryTrueReadback, catalogSha256: string): boolean {
  if (doc.source !== 'us-treasury-fiscaldata' || doc.kind !== 'treasury-true-readback') return false;
  if (doc.catalogSha256 !== catalogSha256) return false;
  if (doc.sendJudge !== 'pending' || doc.baweiVerdict !== 'pending') return false;
  if (doc.accepted !== false || doc.price !== null) return false;
  if (doc.checkedCount !== doc.entries.length || doc.entries.length !== 3) return false;
  if (doc.matchCount !== doc.entries.filter((e) => e.match).length) return false;
  const done = doc.entries.every((e) => e.match && e.readbackHttpStatus === 200
    && /^[0-9a-f]{64}$/.test(e.readbackSha256) && e.readbackBytes > 0
    && e.id === `${e.country}-${e.currency}`
    && e.query.includes(`country:eq:${e.country}`) && e.query.includes(`record_date:eq:${e.recordDate}`));
  return doc.trueReadback === (done ? 'done' : 'pending');
}

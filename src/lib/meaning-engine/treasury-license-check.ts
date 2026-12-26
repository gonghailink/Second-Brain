// 意义引擎第七门 US Treasury 许可核（CMD254·liudi-real-s6o-1225）
// 官方 API Documentation「License and Authorization」真抓:数据 free without
// restriction,可 copy/adapt/redistribute 供 non-commercial or commercial purposes;
// About Us 同口径交叉。commercialAll=true 仅指本源数据许可,不冒充已售卖/已验收。
export interface TreasuryLicenseDoc {
  source: 'us-treasury-fiscaldata'; kind: 'treasury-license-check'; cmd: 'CMD20261225254';
  catalogSha256: string; checkedAt: string;
  evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
  secondaryEvidenceUrl: string; secondaryHttpStatus: number;
  secondaryBytes: number; secondarySha256: string;
  freeWithoutRestriction: true; copyAdaptRedistribute: true; commercialUse: true;
  clause: string; commercialAll: true;
  verdict: 'checked-open-data-commercial-allowed';
  accepted: false; price: null;
}
export function classifyTreasuryLicensePage(htmlText: string): {
  freeWithoutRestriction: true; copyAdaptRedistribute: true; commercialUse: true;
} {
  const t = htmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!/offered free, without restriction/i.test(t)) throw new Error('treasury free-without-restriction clause not found');
  if (!/copy, adapt, redistribute/i.test(t)) throw new Error('treasury redistribute clause not found');
  if (!/non-commercial or commercial purposes/i.test(t)) throw new Error('treasury commercial clause not found');
  return { freeWithoutRestriction: true, copyAdaptRedistribute: true, commercialUse: true };
}
export function validateTreasuryLicenseDoc(doc: TreasuryLicenseDoc, catalogSha256: string): void {
  if (doc.kind !== 'treasury-license-check' || doc.source !== 'us-treasury-fiscaldata') throw new Error('treasury license kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('treasury license catalog sha mismatch');
  if (doc.evidenceUrl !== 'https://fiscaldata.treasury.gov/api-documentation/') throw new Error('treasury license evidence url invalid');
  if (doc.freeWithoutRestriction !== true || doc.copyAdaptRedistribute !== true || doc.commercialUse !== true) {
    throw new Error('treasury license clauses invalid');
  }
  if (doc.commercialAll !== true || doc.verdict !== 'checked-open-data-commercial-allowed') {
    throw new Error('treasury license verdict invalid');
  }
  if (doc.httpStatus !== 200 || doc.secondaryHttpStatus !== 200
    || !/^[0-9a-f]{64}$/.test(doc.sha256) || !/^[0-9a-f]{64}$/.test(doc.secondarySha256)
    || doc.bytes <= 0 || doc.secondaryBytes <= 0) {
    throw new Error('treasury license evidence invalid');
  }
  if (doc.accepted !== false || doc.price !== null) throw new Error('treasury license accepted/price invalid');
}

// 意义引擎第六门 SEC EDGAR 许可核（CMD252·liudi-real-s1l-1225）
// 官方 Accessing EDGAR Data 页真抓:免费下载+fair access 10 req/s+声明 User-Agent;
// 所抓官方页未明示商用再分发授权,commercialAll 恒 false,许可维 pending,不冒充商用可。
export interface SecLicenseDoc {
  source: 'sec-edgar'; kind: 'sec-edgar-license-check'; cmd: 'CMD20261225252';
  catalogSha256: string; checkedAt: string;
  evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
  freeDownload: true; maxRequestsPerSecond: 10; declaredUserAgentRequired: true;
  commercialRedistribution: 'pending-not-explicitly-granted-on-fetched-pages';
  commercialAll: false; verdict: 'checked-free-fair-access-commercial-pending';
  accepted: false; price: null;
}
export function classifySecLicensePage(htmlText: string): {
  freeDownload: true; maxRequestsPerSecond: 10; declaredUserAgentRequired: true;
} {
  const t = htmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!/access and download this information for free/i.test(t)) throw new Error('sec free download clause not found');
  if (!/max request rate: 10 requests\/second/i.test(t)) throw new Error('sec fair access rate not found');
  if (!/declare your user agent/i.test(t)) throw new Error('sec user-agent clause not found');
  return { freeDownload: true, maxRequestsPerSecond: 10, declaredUserAgentRequired: true };
}
export function validateSecLicenseDoc(doc: SecLicenseDoc, catalogSha256: string): void {
  if (doc.kind !== 'sec-edgar-license-check' || doc.source !== 'sec-edgar') throw new Error('sec license kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('sec license catalog sha mismatch');
  if (doc.freeDownload !== true || doc.maxRequestsPerSecond !== 10 || doc.declaredUserAgentRequired !== true) {
    throw new Error('sec license fair-access invalid');
  }
  if (doc.commercialAll !== false
    || doc.commercialRedistribution !== 'pending-not-explicitly-granted-on-fetched-pages') {
    throw new Error('sec license commercial must stay pending/false');
  }
  if (doc.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(doc.sha256) || doc.bytes <= 0) {
    throw new Error('sec license evidence invalid');
  }
  if (doc.accepted !== false || doc.price !== null) throw new Error('sec license accepted/price invalid');
}

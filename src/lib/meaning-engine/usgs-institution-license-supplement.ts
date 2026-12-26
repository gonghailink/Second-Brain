// USGS 机构+许可补维（CMD254·liudi-real-s3v-1225）：再探两维 pending 的缺口补齐。
// 机构:官方 ComCat contributors 页逐字 "US - USGS National Earthquake Information
// Center, PDE (aka GS, NEIC, ADMIN, OFFICIAL)"——样本 net 全 us 归属 USGS NEIC 有据,
// 不再靠 net 码推断。许可:官方版权页(与再探同版 sha)USGS 自产数据 U.S. Public
// Domain+须署名 credit;非 USGS 材料不自动适用,commercialAll 恒 false,涉商用开启
// 停报掌舵人,不自翻商用。
export interface UsgsInstitutionLicenseSupplementDoc {
  source: 'usgs-earthquake'; kind: 'usgs-institution-license-supplement'; cmd: 'CMD20261225254';
  catalogSha256: string; checkedAt: string;
  institution: { evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
    verbatim: string; sampleNets: string[]; institutionName: 'USGS National Earthquake Information Center (NEIC)' };
  license: { evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
    statement: string; creditAsk: string; nonUsgsCaveat: string; commercialAll: false };
  accepted: false; price: null;
}
const SHA = /^[0-9a-f]{64}$/;
export function classifyUsgsContributorsPage(htmlText: string) {
  const t = htmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (!/US - USGS National Earthquake Information Center, PDE \(aka GS, NEIC, ADMIN, OFFICIAL\)/.test(t))
    throw new Error('usgs contributor us verbatim not found');
  return { institutionName: 'USGS National Earthquake Information Center (NEIC)' as const };
}
export function classifyUsgsCopyrightPage(htmlText: string) {
  const t = htmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/&nbsp;/g, ' ');
  if (!/USGS-authored or produced data and information are considered to be in the U\.S\. Public Domain/.test(t))
    throw new Error('usgs public domain statement not found');
  if (!/we ask that proper credit be given/.test(t)) throw new Error('usgs credit ask not found');
  if (!/Some non-USGS photographs, images, and\/or graphics/.test(t)) throw new Error('usgs non-usgs caveat not found');
  return { statement: 'USGS-authored or produced data and information are considered to be in the U.S. Public Domain' as const };
}
export function validateUsgsSupplementDoc(d: UsgsInstitutionLicenseSupplementDoc, catalogSha256: string): void {
  if (d.source !== 'usgs-earthquake' || d.kind !== 'usgs-institution-license-supplement')
    throw new Error('usgs supplement kind invalid');
  if (d.catalogSha256 !== catalogSha256) throw new Error('usgs supplement catalog sha mismatch');
  const i = d.institution;
  if (i.evidenceUrl !== 'https://earthquake.usgs.gov/data/comcat/contributors/' || i.httpStatus !== 200 || !SHA.test(i.sha256))
    throw new Error('usgs supplement institution evidence invalid');
  if (!/US - USGS National Earthquake Information Center/.test(i.verbatim))
    throw new Error('usgs supplement verbatim invalid');
  if (i.sampleNets.length !== 3 || i.sampleNets.some(n => n !== 'us'))
    throw new Error('usgs supplement sample nets must be us x3');
  if (i.institutionName !== 'USGS National Earthquake Information Center (NEIC)')
    throw new Error('usgs supplement institution name invalid');
  const l = d.license;
  if (l.evidenceUrl !== 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits'
    || l.httpStatus !== 200 || !SHA.test(l.sha256)) throw new Error('usgs supplement license evidence invalid');
  if (!/U\.S\. Public Domain/.test(l.statement) || !/proper credit/.test(l.creditAsk))
    throw new Error('usgs supplement license statement invalid');
  if (l.commercialAll !== false) throw new Error('usgs supplement commercial must stay closed');
  if (d.accepted !== false || d.price !== null) throw new Error('usgs supplement accepted/price invalid');
}

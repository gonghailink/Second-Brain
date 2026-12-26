// Maven 许可/机构核查校验（CMD254·liudi-real-s6g7-1225）
// 许可 checked-restricted：Maven Central Repository Terms
// of Service 载 Commercial Use of Central without express
// permission from Sonatype 属 Abusive Actions，scraping/
// mirroring 与 excessive consumption of artifacts or
// metadata 亦 barred；Materials 由发布开发者按 applicable
// license 许可，未给包目录数据一揽子商用再分发声明。
// 故 commercialAll=false、attributionRequired=false
// （未见明示署名要求，不垫数），商用停报掌舵人。
// 机构：Maven Central Repository provided/operated by
// Sonatype, Inc.（central.sonatype.org/terms.html 佐证）。
export interface MavenSearchLicenseCheck { source: 'maven-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMavenSearchLicenseCheck(catalogSha256: string, lic: any): MavenSearchLicenseCheck {
  if (!lic || lic.source !== 'maven-search' || lic.verdict !== 'checked-restricted') throw new Error('maven-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('maven-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('maven-search license commercial/attribution');
  if (!String(lic.license).includes('without express permission') || !String(lic.license).includes('scraping/mirroring') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('maven-search license name');
  if (!String(lic.institution).includes('Maven Central') || !String(lic.institution).includes('Sonatype')) throw new Error('maven-search institution');
  const urls = ['https://central.sonatype.org/terms.html', 'https://central.sonatype.org/publish/producer-terms/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('maven-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('maven-search license accepted/price');
  return lic as MavenSearchLicenseCheck;
}

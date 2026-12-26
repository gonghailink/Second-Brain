// DailyMed 许可/机构核查校验（CMD254·liudi-real-s3bq-1225）
// 许可 checked-restricted：NLM Web Policies 载美政府作品不受版权、
// 可自由使用须署名 NLM；但标签由公司提交 FDA，NLM 不保证版权状态、
// 使用者自负核查责任，无一揽子商用再分发声明。
// commercialAll=false，attributionRequired=true，商用停报掌舵人。
// 机构：NLM（NIH 研究所）向公众提供 DailyMed。
export interface DailyMedLicenseCheck { source: 'dailymed-spls'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDailyMedLicenseCheck(catalogSha256: string, lic: any): DailyMedLicenseCheck {
  if (!lic || lic.source !== 'dailymed-spls' || lic.verdict !== 'checked-restricted') throw new Error('dailymed license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('dailymed license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('dailymed license commercial/attribution');
  if (!String(lic.license).includes('cannot guarantee copyright status') || !String(lic.license).includes('submitted by companies to FDA') || !String(lic.license).includes('acknowledgement of NLM')) throw new Error('dailymed license name');
  if (!String(lic.institution).includes('National Library of Medicine') || !String(lic.institution).includes('DailyMed')) throw new Error('dailymed institution');
  const urls = ['https://dailymed.nlm.nih.gov/dailymed/about-dailymed.cfm', 'https://www.nlm.nih.gov/web_policies.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('dailymed license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('dailymed license accepted/price');
  return lic as DailyMedLicenseCheck;
}

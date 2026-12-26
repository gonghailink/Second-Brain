// NHL 官方积分榜许可/机构核查校验（CMD254·liudi-real-s3j5-1225）
// 许可 checked-restricted：NHL Terms of Service 明示 Services/NHL
// Content 只许 non-commercial, informational, personal use，
// 嵌入内容商用须 NHL express written approval；未见无条件商用
// 再分发许可 → commercialAll=false、attributionRequired=false
// (未见强制署名条款,不垫数)，商用停报掌舵人。
// 机构：NHL Interactive CyberEnterprises, LLC / NHL Enterprises /
// National Hockey League。
export interface NhlStandingsLicenseCheck { source: 'nhl-standings'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateNhlStandingsLicenseCheck(catalogSha256: string, lic: any): NhlStandingsLicenseCheck {
  if (!lic || lic.source !== 'nhl-standings' || lic.verdict !== 'checked-restricted') throw new Error('nhl-standings license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('nhl-standings license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('nhl-standings license commercial/attribution');
  if (!String(lic.license).includes('non-commercial') || !String(lic.license).includes('personal use') || !String(lic.license).includes('not unconditional')) throw new Error('nhl-standings license name');
  if (!String(lic.institution).includes('NHL Interactive CyberEnterprises') || !String(lic.institution).includes('National Hockey League')) throw new Error('nhl-standings institution');
  const urls = ['https://www.nhl.com/info/terms-of-service', 'https://www.nhl.com/standings'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('nhl-standings license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('nhl-standings license accepted/price');
  return lic as NhlStandingsLicenseCheck;
}

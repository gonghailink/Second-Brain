// Spaceflight News 许可/机构核查校验（CMD254·liudi-real-s1g3-1225）
// 许可 checked-restricted：官方站/文档未给文章目录数据一揽子
// 商用再分发声明；文章元数据聚合自多家新闻源（样本
// Spaceflight Now/NASA/ESA），权利归各原源。故
// commercialAll=false、attributionRequired=false（未见明示
// 署名要求，不垫数），商用停报掌舵人。机构：Spaceflight
// News API by The Space Devs（官网版权行佐证）。
export interface SpaceflightArticlesLicenseCheck { source: 'spaceflight-articles'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateSpaceflightArticlesLicenseCheck(catalogSha256: string, lic: any): SpaceflightArticlesLicenseCheck {
  if (!lic || lic.source !== 'spaceflight-articles' || lic.verdict !== 'checked-restricted') throw new Error('spaceflight-articles license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('spaceflight-articles license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('spaceflight-articles license commercial/attribution');
  if (!String(lic.license).includes('various news sources') || !String(lic.license).includes('rights per original source') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('spaceflight-articles license name');
  if (!String(lic.institution).includes('Spaceflight News API') || !String(lic.institution).includes('The Space Devs')) throw new Error('spaceflight-articles institution');
  const urls = ['https://spaceflightnewsapi.net/', 'https://api.spaceflightnewsapi.net/v4/docs/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('spaceflight-articles license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('spaceflight-articles license accepted/price');
  return lic as SpaceflightArticlesLicenseCheck;
}

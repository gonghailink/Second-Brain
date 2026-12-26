// Wikidata 许可/机构核查校验（CMD254·liudi-real-s1an-1225）
// 许可 checked：Wikidata:Licensing 明示结构化数据（main/Property/
// Lexeme/EntitySchema 命名空间）以 Creative Commons Zero 释入公有
// 领域；其它命名空间文本 CC BY-SA 4.0 不在本源范围。主页明示
// data free to use under CC0 "No rights reserved"。
// commercialAll=true 仅指本源结构化数据 CC0，不冒充已售卖/已验收；
// attributionRequired=false（CC0 无署名义务）。
// 机构：Wikidata 为 Wikimedia 运动自由知识库，Introduction 明示
// wikis maintained by the Wikimedia Foundation，不垫运营主体。
export interface WikidataLicenseCheck { source: 'wikidata'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateWikidataLicenseCheck(catalogSha256: string, lic: any): WikidataLicenseCheck {
  if (!lic || lic.source !== 'wikidata' || lic.verdict !== 'checked') throw new Error('wikidata license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('wikidata license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('wikidata license commercial/attribution');
  if (!String(lic.license).includes('Creative Commons Zero (CC0)')) throw new Error('wikidata license name');
  if (!String(lic.institution).includes('Wikimedia Foundation')) throw new Error('wikidata institution');
  const urls = ['https://www.wikidata.org/wiki/Wikidata:Licensing', 'https://www.wikidata.org/wiki/Wikidata:Main_Page', 'https://www.wikidata.org/wiki/Wikidata:Introduction'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('wikidata license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('wikidata license accepted/price');
  return lic as WikidataLicenseCheck;
}

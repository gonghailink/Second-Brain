// YGOPRODeck 卡牌目录 许可/机构核查校验（CMD254·liudi-real-s6k90-1225）
// 许可 checked-restricted：API guide 明示 free Yu-Gi-Oh! API
// available for public consumption、限速 20 req/s、勿热链图片；
// 但 Yu-Gi-Oh! literal/graphical information（含 card images、
// symbols、card text）copyright 4K Media Inc（Konami Digital
// Entertainment 子公司），本站 not produced/endorsed/supported/
// affiliated with 4K Media or Konami，其余内容 © YGOPRODeck。
// guide 未给 blanket 商用再分发许可，不作商用假设。
// commercialAll=false、attributionRequired=false（guide 未明示
// 署名义务），商用停报掌舵人。机构 YGOPRODeck（站点/API 运营方）。
export interface YgoprodeckCardsLicenseCheck { source: 'ygoprodeck-cards'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateYgoprodeckCardsLicenseCheck(catalogSha256: string, lic: any): YgoprodeckCardsLicenseCheck {
  if (!lic || lic.source !== 'ygoprodeck-cards' || lic.verdict !== 'checked-restricted') throw new Error('ygoprodeck-cards license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ygoprodeck-cards license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('ygoprodeck-cards license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('public consumption') || !String(lic.license).includes('copyright 4K Media') || !String(lic.license).includes('no blanket')) throw new Error('ygoprodeck-cards license name');
  if (!String(lic.institution).includes('YGOPRODeck') || !String(lic.institution).includes('affiliated with 4K Media')) throw new Error('ygoprodeck-cards institution');
  const urls = ['https://ygoprodeck.com/api-guide/', 'https://ygoprodeck.com/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ygoprodeck-cards license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ygoprodeck-cards license accepted/price');
  return lic as YgoprodeckCardsLicenseCheck;
}

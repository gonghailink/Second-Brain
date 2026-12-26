// Scryfall 卡牌检索许可/机构核查校验（CMD254·liudi-real-s3d8-1225）
// 许可 checked-restricted：官方 API 文档载卡牌数据依 Wizards of
// the Coast Fan Content Policy 免费提供，用于 Magic 软件/研究/
// 社区内容；不得 paywall Scryfall 数据、不得简单转包/再发布/
// 代理数据且软件须创造附加价值、不得暗示 Scryfall 背书；
// Magic: The Gathering 文字与图形信息版权归 Wizards of the
// Coast, LLC。无一揽子商用再分发声明，故 commercialAll=false；
// 数据署名无强制（画师/版权规则针对图片，样本不收图片），
// attributionRequired=false。机构：Scryfall（非官方 Fan
// Content，非 Wizards of the Coast 出品或背书）。
export interface ScryfallCardsSearchLicenseCheck { source: 'scryfall-cards-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateScryfallCardsSearchLicenseCheck(catalogSha256: string, lic: any): ScryfallCardsSearchLicenseCheck {
  if (!lic || lic.source !== 'scryfall-cards-search' || lic.verdict !== 'checked-restricted') throw new Error('scryfall-cards-search license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('scryfall-cards-search license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('scryfall-cards-search license commercial/attribution');
  if (!String(lic.license).includes('Fan Content Policy') || !String(lic.license).includes('paywall') || !String(lic.license).includes('repackage/republish/proxy') || !String(lic.license).includes('copyright Wizards of the Coast')) throw new Error('scryfall-cards-search license name');
  if (!String(lic.institution).includes('Scryfall') || !String(lic.institution).includes('not produced by or endorsed by Wizards of the Coast')) throw new Error('scryfall-cards-search institution');
  const urls = ['https://scryfall.com/docs/api', 'https://scryfall.com/docs/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('scryfall-cards-search license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('scryfall-cards-search license accepted/price');
  return lic as ScryfallCardsSearchLicenseCheck;
}
